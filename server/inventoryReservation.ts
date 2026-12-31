/**
 * Server-side atomic stock reservation & oversell prevention engine.
 *
 * Prevents two concurrent buyers from purchasing the last unit of a variant.
 * Also tracks active gift-card and loyalty-point holds so balances cannot be
 * double-spent across simultaneous checkout sessions before settlement.
 *
 * Note: Reservations expire automatically after RESERVATION_TTL_MS (20 minutes)
 * if payment is not completed, or immediately on explicit release/cancellation.
 */

export interface StockLineItem {
  productId: string;
  colorId: string;
  size: string;
  quantity: number;
  baseStock: number | null; // null = variantStock not seeded (untracked baseline SKU)
}

export interface StockReservationRecord {
  orderRef: string;
  userId: string;
  status: 'held' | 'committed' | 'released';
  items: { key: string; quantity: number }[];
  giftCardCode?: string;
  giftCardHoldInr: number;
  loyaltyPointsHold: number;
  createdAtMs: number;
  expiresAtMs: number;
}

const RESERVATION_TTL_MS = 20 * 60_000;
const reservations = new Map<string, StockReservationRecord>();
const variantHeldTotals = new Map<string, number>();
const giftCardHeldTotals = new Map<string, number>();
const loyaltyHeldTotals = new Map<string, number>();

export function buildStockVariantKey(productId: string, colorId: string, size: string): string {
  return `${productId}::${colorId}__${size}`;
}

export function cleanupExpiredReservations(nowMs = Date.now()): void {
  for (const [orderRef, rec] of reservations.entries()) {
    if (rec.status === 'held' && nowMs >= rec.expiresAtMs) {
      releaseReservationInternal(rec);
      reservations.delete(orderRef);
    }
  }
}

function releaseReservationInternal(rec: StockReservationRecord): void {
  if (rec.status === 'released') return;
  for (const item of rec.items) {
    const cur = variantHeldTotals.get(item.key) ?? 0;
    const next = Math.max(0, cur - item.quantity);
    if (next === 0) variantHeldTotals.delete(item.key);
    else variantHeldTotals.set(item.key, next);
  }
  if (rec.giftCardCode && rec.giftCardHoldInr > 0) {
    const cur = giftCardHeldTotals.get(rec.giftCardCode) ?? 0;
    const next = Math.max(0, cur - rec.giftCardHoldInr);
    if (next === 0) giftCardHeldTotals.delete(rec.giftCardCode);
    else giftCardHeldTotals.set(rec.giftCardCode, next);
  }
  if (rec.loyaltyPointsHold > 0) {
    const cur = loyaltyHeldTotals.get(rec.userId) ?? 0;
    const next = Math.max(0, cur - rec.loyaltyPointsHold);
    if (next === 0) loyaltyHeldTotals.delete(rec.userId);
    else loyaltyHeldTotals.set(rec.userId, next);
  }
  rec.status = 'released';
}

export function getHeldVariantQuantity(productId: string, colorId: string, size: string): number {
  cleanupExpiredReservations();
  return variantHeldTotals.get(buildStockVariantKey(productId, colorId, size)) ?? 0;
}

export function getHeldGiftCardInr(code: string): number {
  cleanupExpiredReservations();
  return giftCardHeldTotals.get(code.toUpperCase()) ?? 0;
}

export function getHeldLoyaltyPoints(userId: string): number {
  cleanupExpiredReservations();
  return loyaltyHeldTotals.get(userId) ?? 0;
}

export interface ReserveAttemptInput {
  orderRef: string;
  userId: string;
  items: StockLineItem[];
  giftCardCode?: string;
  giftCardAvailableInr?: number;
  giftCardHoldInr?: number;
  loyaltyAvailablePoints?: number;
  loyaltyPointsHold?: number;
}

export function reserveOrderResources(input: ReserveAttemptInput): {
  ok: boolean;
  error?: string;
  code?: string;
  reservation?: StockReservationRecord;
} {
  cleanupExpiredReservations();

  // Idempotent: return existing active reservation for the same orderRef + owner
  const existing = reservations.get(input.orderRef);
  if (existing && existing.userId === input.userId && existing.status !== 'released') {
    return { ok: true, reservation: existing };
  }

  // Validate stock availability atomically (single-threaded Node event loop)
  const aggregated = new Map<string, { qty: number; baseStock: number | null; label: string }>();
  for (const item of input.items) {
    const key = buildStockVariantKey(item.productId, item.colorId, item.size);
    const prev = aggregated.get(key);
    aggregated.set(key, {
      qty: (prev?.qty ?? 0) + item.quantity,
      baseStock: item.baseStock,
      label: `${item.productId} (${item.colorId}/${item.size})`,
    });
  }

  for (const [key, info] of aggregated.entries()) {
    if (info.baseStock !== null) {
      const held = variantHeldTotals.get(key) ?? 0;
      const available = Math.max(0, info.baseStock - held);
      if (info.qty > available) {
        return {
          ok: false,
          code: 'INSUFFICIENT_STOCK',
          error:
            available === 0
              ? `${info.label} is currently out of stock or reserved in another checkout.`
              : `Only ${available} unit${available === 1 ? '' : 's'} remaining for ${info.label}.`,
        };
      }
    }
  }

  // Validate gift card hold
  const gcCode = input.giftCardCode?.trim().toUpperCase() || undefined;
  const gcHold = Math.max(0, Math.round(input.giftCardHoldInr ?? 0));
  if (gcCode && gcHold > 0 && typeof input.giftCardAvailableInr === 'number') {
    const alreadyHeld = giftCardHeldTotals.get(gcCode) ?? 0;
    const availGc = Math.max(0, input.giftCardAvailableInr - alreadyHeld);
    if (gcHold > availGc) {
      return {
        ok: false,
        code: 'GIFT_CARD_RESERVED',
        error: `Gift card ${gcCode} only has ₹${availGc.toLocaleString('en-IN')} currently available after pending checkouts.`,
      };
    }
  }

  // Validate loyalty points hold
  const ptsHold = Math.max(0, Math.floor(input.loyaltyPointsHold ?? 0));
  if (ptsHold > 0 && typeof input.loyaltyAvailablePoints === 'number') {
    const alreadyHeld = loyaltyHeldTotals.get(input.userId) ?? 0;
    const availPts = Math.max(0, input.loyaltyAvailablePoints - alreadyHeld);
    if (ptsHold > availPts) {
      return {
        ok: false,
        code: 'LOYALTY_RESERVED',
        error: `Only ${availPts} loyalty points are currently available after pending checkouts.`,
      };
    }
  }

  // Commit holds synchronously
  const itemsArr: { key: string; quantity: number }[] = [];
  for (const [key, info] of aggregated.entries()) {
    itemsArr.push({ key, quantity: info.qty });
    variantHeldTotals.set(key, (variantHeldTotals.get(key) ?? 0) + info.qty);
  }
  if (gcCode && gcHold > 0) {
    giftCardHeldTotals.set(gcCode, (giftCardHeldTotals.get(gcCode) ?? 0) + gcHold);
  }
  if (ptsHold > 0) {
    loyaltyHeldTotals.set(input.userId, (loyaltyHeldTotals.get(input.userId) ?? 0) + ptsHold);
  }

  const now = Date.now();
  const record: StockReservationRecord = {
    orderRef: input.orderRef,
    userId: input.userId,
    status: 'held',
    items: itemsArr,
    giftCardCode: gcCode,
    giftCardHoldInr: gcCode ? gcHold : 0,
    loyaltyPointsHold: ptsHold,
    createdAtMs: now,
    expiresAtMs: now + RESERVATION_TTL_MS,
  };
  reservations.set(input.orderRef, record);
  return { ok: true, reservation: record };
}

export function commitOrderReservation(orderRef: string): StockReservationRecord | null {
  const rec = reservations.get(orderRef);
  if (!rec || rec.status === 'released') return null;
  rec.status = 'committed';
  rec.expiresAtMs = Number.MAX_SAFE_INTEGER;
  return rec;
}

export function releaseOrderReservation(orderRef: string, userId?: string): boolean {
  const rec = reservations.get(orderRef);
  if (!rec) return false;
  if (userId && rec.userId !== userId) return false;
  releaseReservationInternal(rec);
  return true;
}

export function getReservationStats(): {
  activeReservations: number;
  heldUnitsTotal: number;
} {
  cleanupExpiredReservations();
  let heldUnitsTotal = 0;
  for (const v of variantHeldTotals.values()) heldUnitsTotal += v;
  return {
    activeReservations: reservations.size,
    heldUnitsTotal,
  };
}

// Periodic sweep (unref so Node tests/processes exit cleanly)
setInterval(() => {
  cleanupExpiredReservations();
}, 60_000).unref();

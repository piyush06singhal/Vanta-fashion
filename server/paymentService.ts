import crypto from 'node:crypto';
import { cleanEnv } from './env';
import {
  fetchAuthoritativeGiftCard,
  fetchAuthoritativeLoyaltyRules,
  fetchAuthoritativeProduct,
  fetchAuthoritativePromotion,
  fetchAuthoritativeSettings,
  fetchUserLoyaltyBalanceWithToken,
} from './firestorePublic';
import {
  StockLineItem,
  commitOrderReservation,
  getHeldGiftCardInr,
  getHeldLoyaltyPoints,
  getHeldVariantQuantity,
  releaseOrderReservation,
  reserveOrderResources,
} from './inventoryReservation';

export class PaymentServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'PAYMENT_ERROR') {
    super(message);
    this.name = 'PaymentServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface PaymentGatewayStatus {
  configured: boolean;
  mode: 'test' | 'live' | 'unconfigured';
  provider: 'razorpay';
  webhookConfigured: boolean;
  keyId: string | null; // Public Razorpay key_id only; never secret
}

export interface BundledCatalogItemMinimal {
  id: string;
  sku: string;
  name: string;
  priceInr: number;
  sizes: string[];
  colors: { id: string; name: string; hex?: string; filterClass?: string }[];
  collectionIds?: string[];
  primaryImage: string;
  primaryObjectPosition?: string;
  variantStock?: Record<string, number>;
}

export interface QuoteRequestInput {
  items: { productId: string; colorId: string; size: string; quantity: number }[];
  deliveryMethod: 'standard' | 'express';
  promoCode?: string;
  giftCardCode?: string;
  loyaltyPointsToRedeem?: number;
  userId?: string;
  userBearerToken?: string;
}

export interface QuotedLineItem {
  productId: string;
  sku: string;
  name: string;
  colorId: string;
  colorName: string;
  size: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
  image: string;
  objectPosition?: string;
  filterClass?: string;
  availableStock: number | null;
  priceSource: 'firestore' | 'bundled';
}

export interface AuthoritativeOrderQuote {
  items: QuotedLineItem[];
  stockLines: StockLineItem[];
  totalUnits: number;
  subtotalInr: number;
  shippingInr: number;
  promoCode?: string;
  promoDiscountInr: number;
  promoMessage?: string;
  giftCardCode?: string;
  giftCardAppliedInr: number;
  giftCardAvailableInr: number;
  giftCardMessage?: string;
  loyaltyPointsApplied: number;
  loyaltyDiscountInr: number;
  loyaltyAvailablePoints: number;
  loyaltyMessage?: string;
  /** Total non-gift-card discount deducted directly from subtotal (promo + loyalty). */
  discountInr: number;
  /** Grand total after promo, loyalty, and shipping (before gift card tender). */
  orderTotalInr: number;
  /** Remaining INR amount due at Razorpay after applying gift card credit. */
  payableInr: number;
  payablePaise: number;
  deliveryMethod: 'standard' | 'express';
  freeShippingThresholdInr: number;
  settingsSource: 'firestore' | 'default';
  quotedAt: string;
}

export interface PaymentIntentRecord {
  orderRef: string;
  razorpayOrderId: string;
  userId: string;
  userEmail: string;
  amountPaise: number;
  orderTotalInr: number;
  payableInr: number;
  subtotalInr: number;
  shippingInr: number;
  discountInr: number;
  promoCode?: string;
  giftCardCode?: string;
  giftCardAppliedInr: number;
  loyaltyPointsApplied: number;
  loyaltyDiscountInr: number;
  status: 'created' | 'paid' | 'failed' | 'refunded';
  razorpayPaymentId?: string;
  refundId?: string;
  refundAmountPaise?: number;
  createdAtMs: number;
  paidAtMs?: number;
}

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';
const paymentIntentsByOrderId = new Map<string, PaymentIntentRecord>();
const paymentIntentsByOrderRef = new Map<string, PaymentIntentRecord>();
const processedWebhookEventIds = new Map<string, number>();
const WEBHOOK_DEDUP_TTL_MS = 24 * 60 * 60_000;

function getRazorpayKeyId(): string {
  return cleanEnv(process.env.RAZORPAY_KEY_ID);
}

function getRazorpayKeySecret(): string {
  return cleanEnv(process.env.RAZORPAY_KEY_SECRET);
}

function getRazorpayWebhookSecret(): string {
  return cleanEnv(process.env.RAZORPAY_WEBHOOK_SECRET);
}

export function isPaymentGatewayConfigured(): boolean {
  const id = getRazorpayKeyId();
  const secret = getRazorpayKeySecret();
  return id.length >= 10 && secret.length >= 10 && (id.startsWith('rzp_test_') || id.startsWith('rzp_live_'));
}

export function isWebhookConfigured(): boolean {
  return getRazorpayWebhookSecret().length >= 10;
}

export function getPaymentGatewayStatus(): PaymentGatewayStatus {
  const configured = isPaymentGatewayConfigured();
  const keyId = getRazorpayKeyId();
  const mode: PaymentGatewayStatus['mode'] = !configured
    ? 'unconfigured'
    : keyId.startsWith('rzp_live_')
      ? 'live'
      : 'test';
  return {
    configured,
    mode,
    provider: 'razorpay',
    webhookConfigured: isWebhookConfigured(),
    keyId: configured ? keyId : null,
  };
}

function timingSafeHexEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(expected.trim().toLowerCase(), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Computes authoritative order pricing server-side from live Firestore public documents
 * (with safe bundled catalog fallback only when a product is not yet seeded).
 * Validates stock levels, promo rules, gift card balances, and loyalty points.
 */
export async function computeAuthoritativeOrderQuote(
  input: QuoteRequestInput,
  bundledCatalog: BundledCatalogItemMinimal[]
): Promise<AuthoritativeOrderQuote> {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new PaymentServiceError('Your bag is empty.', 400, 'EMPTY_BAG');
  }
  if (input.items.length > 20) {
    throw new PaymentServiceError('A single order may contain at most 20 line items.', 400, 'TOO_MANY_ITEMS');
  }

  const catalogMap = new Map(bundledCatalog.map((p) => [p.id, p]));
  const settings = await fetchAuthoritativeSettings();

  const quotedItems: QuotedLineItem[] = [];
  const stockLines: StockLineItem[] = [];
  const productCollectionIds = new Map<string, string[]>();
  let subtotalInr = 0;
  let totalUnits = 0;

  for (const raw of input.items) {
    const productId = String(raw.productId ?? '').trim();
    const colorId = String(raw.colorId ?? '').trim();
    const size = String(raw.size ?? '').trim();
    const quantity = Math.floor(Number(raw.quantity));

    if (!productId || !colorId || !size || !Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
      throw new PaymentServiceError('Invalid bag item specification.', 400, 'INVALID_ITEM');
    }

    const fallbackProduct = catalogMap.get(productId);
    const product = await fetchAuthoritativeProduct(productId, fallbackProduct);
    if (!product) {
      throw new PaymentServiceError(`Product "${productId}" was not found in the catalog.`, 400, 'PRODUCT_NOT_FOUND');
    }
    if (product.status !== 'published') {
      throw new PaymentServiceError(`"${product.name}" is currently unavailable for purchase.`, 400, 'PRODUCT_UNAVAILABLE');
    }

    const color = product.colors.find((c) => c.id === colorId);
    if (!color) {
      throw new PaymentServiceError(`Selected colourway is unavailable for "${product.name}".`, 400, 'INVALID_COLOR');
    }
    if (product.sizes.length > 0 && !product.sizes.includes(size)) {
      throw new PaymentServiceError(`Selected size "${size}" is unavailable for "${product.name}".`, 400, 'INVALID_SIZE');
    }

    const variantKey = `${colorId}__${size}`;
    const hasTrackedStock = product.variantStock && typeof product.variantStock[variantKey] === 'number';
    const baseStock = hasTrackedStock ? Math.max(0, Math.floor(product.variantStock![variantKey])) : null;
    const held = getHeldVariantQuantity(product.id, colorId, size);
    const availableStock = baseStock !== null ? Math.max(0, baseStock - held) : null;

    if (availableStock !== null && quantity > availableStock) {
      throw new PaymentServiceError(
        availableStock === 0
          ? `"${product.name}" (${color.name} / ${size}) is currently out of stock.`
          : `Only ${availableStock} unit${availableStock === 1 ? '' : 's'} available for "${product.name}" (${color.name} / ${size}).`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }

    const resolvedCollectionIds =
      product.collectionIds.length > 0
        ? product.collectionIds
        : (fallbackProduct?.collectionIds ?? []);
    productCollectionIds.set(product.id, resolvedCollectionIds);

    const lineTotalInr = product.priceInr * quantity;
    subtotalInr += lineTotalInr;
    totalUnits += quantity;

    quotedItems.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      colorId: color.id,
      colorName: color.name,
      size,
      unitPriceInr: product.priceInr,
      quantity,
      lineTotalInr,
      image: product.primaryImage,
      objectPosition: product.primaryObjectPosition,
      filterClass: color.filterClass,
      availableStock,
      priceSource: product.source,
    });

    stockLines.push({
      productId: product.id,
      colorId: color.id,
      size,
      quantity,
      baseStock,
    });
  }

  // Shipping fee from authoritative store_settings/public
  const deliveryMethod = input.deliveryMethod === 'express' ? 'express' : 'standard';
  const shippingInr =
    subtotalInr === 0
      ? 0
      : deliveryMethod === 'express'
        ? settings.expressShippingInr
        : subtotalInr >= settings.freeShippingThresholdInr
          ? 0
          : settings.standardShippingInr;

  // Promo code server-side verification
  let promoCode: string | undefined;
  let promoDiscountInr = 0;
  let promoMessage: string | undefined;

  if (input.promoCode && input.promoCode.trim()) {
    const promo = await fetchAuthoritativePromotion(input.promoCode);
    if (!promo) {
      promoMessage = 'Promo code was not found.';
    } else if (!promo.active || promo.campaignStatus === 'paused' || promo.campaignStatus === 'draft') {
      promoMessage = `Promo code ${promo.code} is not active.`;
    } else if (promo.startsAt && Date.parse(promo.startsAt) > Date.now()) {
      promoMessage = `Promo code ${promo.code} has not started yet.`;
    } else if (promo.expiresAt && Date.parse(promo.expiresAt) + 86_399_000 < Date.now()) {
      promoMessage = `Promo code ${promo.code} has expired.`;
    } else if (typeof promo.maxUses === 'number' && promo.usedCount >= promo.maxUses) {
      promoMessage = `Promo code ${promo.code} has reached its usage limit.`;
    } else {
      const hasProdScope = Array.isArray(promo.productIds) && promo.productIds.length > 0;
      const hasColScope = Array.isArray(promo.collectionIds) && promo.collectionIds.length > 0;
      let eligibleSubtotal = subtotalInr;
      if (hasProdScope || hasColScope) {
        eligibleSubtotal = 0;
        for (const item of quotedItems) {
          const itemCollectionIds = productCollectionIds.get(item.productId) ?? [];
          const matchProd = hasProdScope && promo.productIds!.includes(item.productId);
          const matchCol =
            hasColScope &&
            itemCollectionIds.some((cid) => promo.collectionIds!.includes(cid));
          if (matchProd || matchCol) eligibleSubtotal += item.lineTotalInr;
        }
      }
      if (eligibleSubtotal <= 0) {
        promoMessage = `Promo code ${promo.code} does not apply to items in your bag.`;
      } else if (eligibleSubtotal < promo.minOrderInr) {
        promoMessage = `Minimum eligible order for ${promo.code} is ₹${promo.minOrderInr.toLocaleString('en-IN')}.`;
      } else {
        let computed =
          promo.discountType === 'percent'
            ? Math.round((eligibleSubtotal * promo.discountValue) / 100)
            : Math.round(promo.discountValue);
        if (promo.maxDiscountInr && promo.maxDiscountInr > 0) {
          computed = Math.min(computed, promo.maxDiscountInr);
        }
        promoDiscountInr = Math.min(computed, eligibleSubtotal);
        promoCode = promo.code;
        promoMessage = `${promo.label} applied (−₹${promoDiscountInr.toLocaleString('en-IN')}).`;
      }
    }
  }

  // Loyalty points server-side validation (requires verified user token to read balance)
  let loyaltyPointsApplied = 0;
  let loyaltyDiscountInr = 0;
  let loyaltyAvailablePoints = 0;
  let loyaltyMessage: string | undefined;

  if (input.userId && input.userBearerToken) {
    const [rules, rawBalance] = await Promise.all([
      fetchAuthoritativeLoyaltyRules(),
      fetchUserLoyaltyBalanceWithToken(input.userId, input.userBearerToken),
    ]);
    const heldPts = getHeldLoyaltyPoints(input.userId);
    loyaltyAvailablePoints = Math.max(0, rawBalance - heldPts);

    const requestedPts = Math.max(0, Math.floor(Number(input.loyaltyPointsToRedeem ?? 0)));
    if (requestedPts > 0) {
      if (!rules.enabled) {
        loyaltyMessage = 'Loyalty redemption is currently paused.';
      } else if (requestedPts < rules.minRedeemPoints) {
        loyaltyMessage = `Minimum redemption is ${rules.minRedeemPoints} points.`;
      } else if (requestedPts > loyaltyAvailablePoints) {
        loyaltyMessage = `You have ${loyaltyAvailablePoints} points available to redeem.`;
      } else {
        const remainingSubtotal = Math.max(0, subtotalInr - promoDiscountInr);
        const maxDiscount = Math.min(remainingSubtotal, Math.floor(requestedPts * rules.pointValueInr));
        const usedPts = rules.pointValueInr > 0 ? Math.floor(maxDiscount / rules.pointValueInr) : 0;
        if (usedPts >= rules.minRedeemPoints && maxDiscount > 0) {
          loyaltyPointsApplied = usedPts;
          loyaltyDiscountInr = maxDiscount;
          loyaltyMessage = `${usedPts} loyalty points applied (−₹${maxDiscount.toLocaleString('en-IN')}).`;
        } else {
          loyaltyMessage = 'Order subtotal is too low for the selected loyalty points.';
        }
      }
    }
  }

  const discountInr = Math.min(subtotalInr, promoDiscountInr + loyaltyDiscountInr);
  const orderTotalInr = Math.max(0, subtotalInr - discountInr + shippingInr);

  // Gift card server-side validation
  let giftCardCode: string | undefined;
  let giftCardAppliedInr = 0;
  let giftCardAvailableInr = 0;
  let giftCardMessage: string | undefined;

  if (input.giftCardCode && input.giftCardCode.trim()) {
    const gc = await fetchAuthoritativeGiftCard(input.giftCardCode);
    if (!gc) {
      giftCardMessage = 'Gift card code not found.';
    } else if (gc.status !== 'active') {
      giftCardMessage = `Gift card ${gc.code} is ${gc.status}.`;
    } else if (gc.expiresAt && Date.parse(gc.expiresAt) + 86_399_000 < Date.now()) {
      giftCardMessage = `Gift card ${gc.code} has expired.`;
    } else {
      const heldGc = getHeldGiftCardInr(gc.code);
      giftCardAvailableInr = Math.max(0, gc.currentBalanceInr - heldGc);
      if (giftCardAvailableInr <= 0) {
        giftCardMessage = `Gift card ${gc.code} has ₹0 available after pending checkouts.`;
      } else {
        giftCardCode = gc.code;
        giftCardAppliedInr = Math.min(giftCardAvailableInr, orderTotalInr);
        giftCardMessage = `Gift card ${gc.code} applied (−₹${giftCardAppliedInr.toLocaleString('en-IN')}).`;
      }
    }
  }

  const payableInr = Math.max(0, orderTotalInr - giftCardAppliedInr);

  return {
    items: quotedItems,
    stockLines,
    totalUnits,
    subtotalInr,
    shippingInr,
    promoCode,
    promoDiscountInr,
    promoMessage,
    giftCardCode,
    giftCardAppliedInr,
    giftCardAvailableInr,
    giftCardMessage,
    loyaltyPointsApplied,
    loyaltyDiscountInr,
    loyaltyAvailablePoints,
    loyaltyMessage,
    discountInr,
    orderTotalInr,
    payableInr,
    payablePaise: Math.round(payableInr * 100),
    deliveryMethod,
    freeShippingThresholdInr: settings.freeShippingThresholdInr,
    settingsSource: settings.source,
    quotedAt: new Date().toISOString(),
  };
}

function getRazorpayAuthHeader(): string {
  const creds = `${getRazorpayKeyId()}:${getRazorpayKeySecret()}`;
  return `Basic ${Buffer.from(creds, 'utf8').toString('base64')}`;
}

export async function createRazorpayPaymentOrder(params: {
  orderRef: string;
  userId: string;
  userEmail: string;
  quote: AuthoritativeOrderQuote;
}): Promise<{
  razorpayOrderId: string;
  amountPaise: number;
  currency: 'INR';
  keyId: string;
  mode: 'test' | 'live';
}> {
  if (!isPaymentGatewayConfigured()) {
    throw new PaymentServiceError(
      'Payment gateway is not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server secrets.',
      503,
      'PAYMENTS_UNCONFIGURED'
    );
  }

  if (params.quote.payablePaise < 100) {
    throw new PaymentServiceError(
      'Online Razorpay payment requires a minimum payable amount of ₹1 (use gift card settlement if fully covered).',
      400,
      'AMOUNT_BELOW_MINIMUM'
    );
  }

  // Reserve stock, gift card balance, and loyalty points before calling Razorpay
  const reserveRes = reserveOrderResources({
    orderRef: params.orderRef,
    userId: params.userId,
    items: params.quote.stockLines,
    giftCardCode: params.quote.giftCardCode,
    giftCardAvailableInr: params.quote.giftCardAvailableInr,
    giftCardHoldInr: params.quote.giftCardAppliedInr,
    loyaltyAvailablePoints: params.quote.loyaltyAvailablePoints,
    loyaltyPointsHold: params.quote.loyaltyPointsApplied,
  });
  if (!reserveRes.ok) {
    throw new PaymentServiceError(
      reserveRes.error || 'Selected items or balances are currently reserved.',
      409,
      reserveRes.code || 'RESERVATION_CONFLICT'
    );
  }

  try {
    const resp = await fetch(`${RAZORPAY_API_BASE}/orders`, {
      method: 'POST',
      headers: {
        Authorization: getRazorpayAuthHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: params.quote.payablePaise,
        currency: 'INR',
        receipt: params.orderRef.slice(0, 40),
        notes: {
          orderRef: params.orderRef,
          uid: params.userId,
          promoCode: params.quote.promoCode || '',
          giftCardCode: params.quote.giftCardCode || '',
        },
      }),
      signal: AbortSignal.timeout(12_000),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string };
    };

    if (!resp.ok || !data.id) {
      releaseOrderReservation(params.orderRef, params.userId);
      throw new PaymentServiceError(
        data.error?.description || `Razorpay order creation failed (HTTP ${resp.status}).`,
        502,
        'RAZORPAY_ORDER_FAILED'
      );
    }

    const intent: PaymentIntentRecord = {
      orderRef: params.orderRef,
      razorpayOrderId: data.id,
      userId: params.userId,
      userEmail: params.userEmail,
      amountPaise: params.quote.payablePaise,
      orderTotalInr: params.quote.orderTotalInr,
      payableInr: params.quote.payableInr,
      subtotalInr: params.quote.subtotalInr,
      shippingInr: params.quote.shippingInr,
      discountInr: params.quote.discountInr,
      promoCode: params.quote.promoCode,
      giftCardCode: params.quote.giftCardCode,
      giftCardAppliedInr: params.quote.giftCardAppliedInr,
      loyaltyPointsApplied: params.quote.loyaltyPointsApplied,
      loyaltyDiscountInr: params.quote.loyaltyDiscountInr,
      status: 'created',
      createdAtMs: Date.now(),
    };
    paymentIntentsByOrderId.set(data.id, intent);
    paymentIntentsByOrderRef.set(params.orderRef, intent);

    const status = getPaymentGatewayStatus();
    return {
      razorpayOrderId: data.id,
      amountPaise: params.quote.payablePaise,
      currency: 'INR',
      keyId: getRazorpayKeyId(),
      mode: status.mode === 'live' ? 'live' : 'test',
    };
  } catch (err) {
    if (err instanceof PaymentServiceError) throw err;
    releaseOrderReservation(params.orderRef, params.userId);
    throw new PaymentServiceError(
      'Unable to reach Razorpay payment service right now.',
      502,
      'RAZORPAY_UPSTREAM_ERROR'
    );
  }
}

export function verifyRazorpayCheckoutSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  userId: string;
}): PaymentIntentRecord {
  if (!isPaymentGatewayConfigured()) {
    throw new PaymentServiceError('Payment gateway is not configured.', 503, 'PAYMENTS_UNCONFIGURED');
  }
  const intent = paymentIntentsByOrderId.get(params.razorpayOrderId);
  if (!intent) {
    throw new PaymentServiceError(
      'Payment session not found or expired. Please contact support if money was debited.',
      404,
      'PAYMENT_INTENT_NOT_FOUND'
    );
  }
  if (intent.userId !== params.userId) {
    throw new PaymentServiceError('Payment session does not belong to this account.', 403, 'FORBIDDEN_PAYMENT');
  }

  const expected = crypto
    .createHmac('sha256', getRazorpayKeySecret())
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');

  if (!timingSafeHexEqual(params.razorpaySignature, expected)) {
    throw new PaymentServiceError('Payment signature verification failed.', 400, 'INVALID_SIGNATURE');
  }

  if (intent.status !== 'paid') {
    intent.status = 'paid';
    intent.razorpayPaymentId = params.razorpayPaymentId;
    intent.paidAtMs = Date.now();
    commitOrderReservation(intent.orderRef);
  }
  return intent;
}

export function verifyAndProcessRazorpayWebhook(
  rawBody: Buffer,
  signatureHeader: string,
  eventIdHeader?: string
): {
  duplicate: boolean;
  event: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status: string;
} {
  if (!isWebhookConfigured()) {
    throw new PaymentServiceError(
      'Razorpay webhook secret (RAZORPAY_WEBHOOK_SECRET) is not configured.',
      503,
      'WEBHOOK_UNCONFIGURED'
    );
  }

  const expected = crypto
    .createHmac('sha256', getRazorpayWebhookSecret())
    .update(rawBody)
    .digest('hex');

  if (!timingSafeHexEqual(signatureHeader, expected)) {
    throw new PaymentServiceError('Invalid webhook signature.', 401, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const payload = JSON.parse(rawBody.toString('utf8')) as {
    event?: string;
    payload?: {
      payment?: { entity?: { id?: string; order_id?: string; status?: string; amount?: number } };
      refund?: { entity?: { id?: string; payment_id?: string; amount?: number; status?: string } };
    };
  };

  const eventName = String(payload.event ?? 'unknown');
  const paymentEntity = payload.payload?.payment?.entity;
  const refundEntity = payload.payload?.refund?.entity;

  // Idempotency key using Razorpay event header or deterministic fallback
  const dedupKey =
    (eventIdHeader && eventIdHeader.trim()) ||
    `${eventName}:${paymentEntity?.id || refundEntity?.id || crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`;

  const now = Date.now();
  for (const [k, exp] of processedWebhookEventIds.entries()) {
    if (now >= exp) processedWebhookEventIds.delete(k);
  }
  if (processedWebhookEventIds.has(dedupKey)) {
    return {
      duplicate: true,
      event: eventName,
      razorpayOrderId: paymentEntity?.order_id,
      razorpayPaymentId: paymentEntity?.id || refundEntity?.payment_id,
      status: 'already_processed',
    };
  }
  processedWebhookEventIds.set(dedupKey, now + WEBHOOK_DEDUP_TTL_MS);

  if (eventName === 'payment.captured' && paymentEntity?.order_id) {
    const intent = paymentIntentsByOrderId.get(paymentEntity.order_id);
    if (intent && intent.status !== 'paid') {
      intent.status = 'paid';
      intent.razorpayPaymentId = paymentEntity.id;
      intent.paidAtMs = now;
      commitOrderReservation(intent.orderRef);
    }
    return {
      duplicate: false,
      event: eventName,
      razorpayOrderId: paymentEntity.order_id,
      razorpayPaymentId: paymentEntity.id,
      status: 'paid',
    };
  }

  if (eventName === 'payment.failed' && paymentEntity?.order_id) {
    const intent = paymentIntentsByOrderId.get(paymentEntity.order_id);
    if (intent && intent.status === 'created') {
      intent.status = 'failed';
      releaseOrderReservation(intent.orderRef, intent.userId);
    }
    return {
      duplicate: false,
      event: eventName,
      razorpayOrderId: paymentEntity.order_id,
      razorpayPaymentId: paymentEntity.id,
      status: 'failed',
    };
  }

  if (eventName === 'refund.processed' && refundEntity?.payment_id) {
    for (const intent of paymentIntentsByOrderId.values()) {
      if (intent.razorpayPaymentId === refundEntity.payment_id) {
        intent.status = 'refunded';
        intent.refundId = refundEntity.id;
        intent.refundAmountPaise = refundEntity.amount;
        break;
      }
    }
    return {
      duplicate: false,
      event: eventName,
      razorpayPaymentId: refundEntity.payment_id,
      status: 'refunded',
    };
  }

  return {
    duplicate: false,
    event: eventName,
    razorpayOrderId: paymentEntity?.order_id,
    razorpayPaymentId: paymentEntity?.id,
    status: 'ignored',
  };
}

export async function issueRazorpayRefund(params: {
  paymentId: string;
  amountInr?: number;
  reason?: string;
}): Promise<{
  refundId: string;
  paymentId: string;
  amountInr: number;
  status: string;
}> {
  if (!isPaymentGatewayConfigured()) {
    throw new PaymentServiceError(
      'Payment gateway is not configured on the server.',
      503,
      'PAYMENTS_UNCONFIGURED'
    );
  }
  const paymentId = params.paymentId.trim();
  if (!/^pay_[A-Za-z0-9]{6,32}$/.test(paymentId)) {
    throw new PaymentServiceError('Valid Razorpay payment ID (pay_...) is required.', 400, 'INVALID_PAYMENT_ID');
  }

  const body: Record<string, unknown> = {};
  if (typeof params.amountInr === 'number' && Number.isFinite(params.amountInr) && params.amountInr > 0) {
    body.amount = Math.round(params.amountInr * 100);
  }
  if (params.reason?.trim()) {
    body.notes = { reason: params.reason.trim().slice(0, 120) };
  }

  const resp = await fetch(`${RAZORPAY_API_BASE}/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    headers: {
      Authorization: getRazorpayAuthHeader(),
      'Content-Type': 'application/json',
      'X-Razorpay-Idempotency': `vanta-ref-${paymentId}-${body.amount ?? 'full'}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    id?: string;
    payment_id?: string;
    amount?: number;
    status?: string;
    error?: { description?: string };
  };
  if (!resp.ok || !data.id) {
    throw new PaymentServiceError(
      data.error?.description || `Razorpay refund failed (HTTP ${resp.status}).`,
      502,
      'RAZORPAY_REFUND_FAILED'
    );
  }

  for (const intent of paymentIntentsByOrderId.values()) {
    if (intent.razorpayPaymentId === paymentId) {
      intent.status = 'refunded';
      intent.refundId = data.id;
      intent.refundAmountPaise = data.amount;
      break;
    }
  }

  return {
    refundId: data.id,
    paymentId: data.payment_id || paymentId,
    amountInr: Math.round((Number(data.amount ?? 0) / 100) * 100) / 100,
    status: String(data.status ?? 'processed'),
  };
}

export function getPaymentIntentByOrderRef(orderRef: string): PaymentIntentRecord | null {
  return paymentIntentsByOrderRef.get(orderRef) ?? null;
}

export function signPaymentReceipt(intent: PaymentIntentRecord, secret: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      orderRef: intent.orderRef,
      razorpayOrderId: intent.razorpayOrderId,
      razorpayPaymentId: intent.razorpayPaymentId,
      amountPaise: intent.amountPaise,
      paidAtMs: intent.paidAtMs,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

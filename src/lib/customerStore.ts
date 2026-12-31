import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CustomerAddress,
  OrderStatus,
  PreviewOrder,
  ProductCategory,
  StylePreferences,
  UserProfile,
  WishlistEntry,
} from '../types';
import { OperationType, db, handleFirestoreError } from './firebase';
import { EMAIL_REGEX, VALID_ID_REGEX, clip, formatStoreTimestamp } from './storeHelpers';

export { EMAIL_REGEX, VALID_ID_REGEX, clip };

export function generateAddressId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `addr_${Date.now()}_${rand}`;
}

export function sanitizePhone(phone: string): string {
  return phone.trim().slice(0, 24);
}

const VALID_CATEGORIES: ProductCategory[] = [
  'outerwear',
  'hoodies',
  'tees',
  'trousers',
  'footwear',
  'accessories',
];

export function sanitizeStylePreferences(raw: unknown): StylePreferences | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const cleanList = (val: unknown, max: number) =>
    Array.isArray(val)
      ? Array.from(
          new Set(
            val
              .map((entry) => (typeof entry === 'string' ? entry.trim().slice(0, 40) : ''))
              .filter(Boolean)
          )
        ).slice(0, max)
      : [];

  const preferredCategories = cleanList(obj.preferredCategories, 6).filter((c): c is ProductCategory =>
    VALID_CATEGORIES.includes(c as ProductCategory)
  );
  const budgetRaw = Number(obj.budgetMaxInr);
  const budgetMaxInr =
    obj.budgetMaxInr === null || obj.budgetMaxInr === undefined || obj.budgetMaxInr === ''
      ? null
      : Number.isFinite(budgetRaw) && budgetRaw > 0
      ? Math.min(Math.round(budgetRaw), 500000)
      : null;

  return {
    styles: cleanList(obj.styles, 8),
    preferredColors: cleanList(obj.preferredColors, 8),
    preferredFits: cleanList(obj.preferredFits, 6),
    preferredCategories,
    budgetMaxInr,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt.slice(0, 40) : undefined,
  };
}

// === Customer Profile ===
export async function fetchCustomerProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      fullName: String(data.fullName ?? ''),
      email: String(data.email ?? ''),
      phone: typeof data.phone === 'string' ? data.phone : '',
      defaultAddressId:
        typeof data.defaultAddressId === 'string' ? data.defaultAddressId : '',
      stylePreferences: sanitizeStylePreferences(data.stylePreferences),
      notificationPreferences:
        data.notificationPreferences && typeof data.notificationPreferences === 'object'
          ? (data.notificationPreferences as UserProfile['notificationPreferences'])
          : undefined,
      marketingConsent: Boolean(data.marketingConsent),
      referralCode: typeof data.referralCode === 'string' ? data.referralCode : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureCustomerProfile(
  uid: string,
  defaults: { fullName: string; email: string; phone?: string }
): Promise<UserProfile> {
  const existing = await fetchCustomerProfile(uid);
  if (existing) return existing;

  const path = `users/${uid}`;
  const fullName = clip(defaults.fullName, 100) || 'VANTA Client';
  const email = clip(defaults.email, 160);
  const phone = sanitizePhone(defaults.phone ?? '');

  try {
    await setDoc(doc(db, 'users', uid), {
      uid,
      fullName: fullName.length >= 2 ? fullName : 'VANTA Client',
      email,
      ...(phone ? { phone } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { uid, fullName, email, phone, defaultAddressId: '' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCustomerProfile(
  uid: string,
  patch: { fullName: string; email: string; phone?: string; defaultAddressId?: string }
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const fullName = clip(patch.fullName, 100);
  const email = clip(patch.email, 160);
  const phone = sanitizePhone(patch.phone ?? '');
  const defaultAddressId = clip(patch.defaultAddressId, 128);

  const payload: Record<string, unknown> = {
    fullName,
    email,
    phone,
    updatedAt: serverTimestamp(),
  };
  if (defaultAddressId !== '') {
    payload.defaultAddressId = defaultAddressId;
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
    return {
      uid,
      fullName,
      email,
      phone,
      defaultAddressId: defaultAddressId || undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCustomerStylePreferences(
  uid: string,
  prefs: StylePreferences
): Promise<StylePreferences> {
  const path = `users/${uid}`;
  const clean = sanitizeStylePreferences({
    ...prefs,
    updatedAt: new Date().toISOString(),
  }) ?? {
    styles: [],
    preferredColors: [],
    preferredFits: [],
    preferredCategories: [],
    budgetMaxInr: null,
    updatedAt: new Date().toISOString(),
  };

  try {
    await updateDoc(doc(db, 'users', uid), {
      stylePreferences: {
        styles: clean.styles,
        preferredColors: clean.preferredColors,
        preferredFits: clean.preferredFits,
        preferredCategories: clean.preferredCategories,
        budgetMaxInr: clean.budgetMaxInr,
        updatedAt: clean.updatedAt ?? new Date().toISOString(),
      },
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// === Saved Addresses ===
export async function fetchCustomerAddresses(uid: string): Promise<CustomerAddress[]> {
  const path = `users/${uid}/addresses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'addresses'),
      where('userId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const updatedMs = formatStoreTimestamp(data.updatedAt).ms;
        return {
          address: {
            id: String(data.id ?? d.id),
            userId: String(data.userId ?? uid),
            label: typeof data.label === 'string' ? data.label : '',
            fullName: String(data.fullName ?? ''),
            phone: String(data.phone ?? ''),
            line1: String(data.line1 ?? ''),
            line2: typeof data.line2 === 'string' ? data.line2 : '',
            city: String(data.city ?? ''),
            state: String(data.state ?? ''),
            postalCode: String(data.postalCode ?? ''),
            country: String(data.country ?? 'India'),
            isDefault: Boolean(data.isDefault),
          },
          updatedMs,
        };
      })
      .sort((a, b) => Number(b.address.isDefault) - Number(a.address.isDefault) || b.updatedMs - a.updatedMs)
      .map((entry) => entry.address);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomerAddress(
  uid: string,
  address: Omit<CustomerAddress, 'id' | 'userId'>,
  existingId?: string,
  currentAddresses: CustomerAddress[] = []
): Promise<CustomerAddress[]> {
  const addressId = existingId ?? generateAddressId();
  const path = `users/${uid}/addresses/${addressId}`;
  const isDefault = Boolean(address.isDefault || currentAddresses.length === 0);

  const sanitized = {
    label: clip(address.label, 40),
    fullName: clip(address.fullName, 100),
    phone: sanitizePhone(address.phone),
    line1: clip(address.line1, 200),
    line2: clip(address.line2, 200),
    city: clip(address.city, 80),
    state: clip(address.state, 80),
    postalCode: clip(address.postalCode, 12),
    country: clip(address.country || 'India', 60),
    isDefault,
  };

  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'users', uid, 'addresses', addressId);

    if (existingId) {
      batch.update(ref, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        id: addressId,
        userId: uid,
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (isDefault) {
      for (const other of currentAddresses) {
        if (other.id !== addressId && other.isDefault) {
          batch.update(doc(db, 'users', uid, 'addresses', other.id), {
            isDefault: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
      batch.update(doc(db, 'users', uid), {
        defaultAddressId: addressId,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return fetchCustomerAddresses(uid);
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCustomerAddress(
  uid: string,
  addressId: string,
  currentAddresses: CustomerAddress[]
): Promise<CustomerAddress[]> {
  const path = `users/${uid}/addresses/${addressId}`;
  try {
    const target = currentAddresses.find((a) => a.id === addressId);
    const remaining = currentAddresses.filter((a) => a.id !== addressId);

    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'addresses', addressId));

    if (target?.isDefault && remaining.length > 0) {
      const nextDefault = remaining[0];
      batch.update(doc(db, 'users', uid, 'addresses', nextDefault.id), {
        isDefault: true,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', uid), {
        defaultAddressId: nextDefault.id,
        updatedAt: serverTimestamp(),
      });
    } else if (target?.isDefault) {
      batch.update(doc(db, 'users', uid), {
        defaultAddressId: '',
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return fetchCustomerAddresses(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setDefaultCustomerAddress(
  uid: string,
  addressId: string,
  currentAddresses: CustomerAddress[]
): Promise<CustomerAddress[]> {
  const path = `users/${uid}/addresses/${addressId}`;
  try {
    const batch = writeBatch(db);
    for (const addr of currentAddresses) {
      const shouldBeDefault = addr.id === addressId;
      if (addr.isDefault !== shouldBeDefault) {
        batch.update(doc(db, 'users', uid, 'addresses', addr.id), {
          isDefault: shouldBeDefault,
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.update(doc(db, 'users', uid), {
      defaultAddressId: addressId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return fetchCustomerAddresses(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// === Wishlist ===
export async function fetchCustomerWishlist(uid: string): Promise<WishlistEntry[]> {
  const path = `users/${uid}/wishlist`;
  try {
    const q = query(
      collection(db, 'users', uid, 'wishlist'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          entry: {
            productId: String(data.productId ?? d.id),
            userId: String(data.userId ?? uid),
            colorId: typeof data.colorId === 'string' ? data.colorId : undefined,
          },
          addedAtMs: formatStoreTimestamp(data.addedAt).ms,
        };
      })
      .sort((a, b) => b.addedAtMs - a.addedAtMs)
      .map((wrapped) => wrapped.entry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addWishlistEntry(
  uid: string,
  productId: string,
  colorId?: string
): Promise<void> {
  const path = `users/${uid}/wishlist/${productId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'wishlist', productId), {
      productId,
      userId: uid,
      ...(colorId ? { colorId: clip(colorId, 64) } : {}),
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeWishlistEntry(uid: string, productId: string): Promise<void> {
  const path = `users/${uid}/wishlist/${productId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'wishlist', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === Orders ===
export function resolveOrderPaymentStatusLabel(
  order: Pick<
    PreviewOrder,
    | 'razorpayOrderId'
    | 'razorpayPaymentId'
    | 'paymentMethod'
    | 'giftCardCode'
    | 'giftCardAppliedInr'
    | 'paymentStatusLabel'
  >,
  computedTotalInr: number
): string {
  if (
    order.razorpayOrderId &&
    /^order_[a-zA-Z0-9]+$/.test(order.razorpayOrderId.trim()) &&
    order.razorpayPaymentId &&
    /^pay_[a-zA-Z0-9]+$/.test(order.razorpayPaymentId.trim())
  ) {
    return `Razorpay Verified (${clip(order.razorpayPaymentId.trim(), 64)})`;
  }
  if (
    order.giftCardCode &&
    typeof order.giftCardAppliedInr === 'number' &&
    order.giftCardAppliedInr >= computedTotalInr &&
    order.paymentStatusLabel === 'Gift Card Settled — Zero Balance Due'
  ) {
    return 'Gift Card Settled — Zero Balance Due';
  }
  if (order.paymentMethod === 'cod') {
    return 'Cash on Delivery — Pending Collection';
  }
  return 'Demonstration / Unpaid — No Real Payment Processed';
}

export function mapOrderDoc(id: string, data: Record<string, unknown>, uid: string): PreviewOrder {
  const validStatuses: OrderStatus[] = [
    'placed',
    'confirmed',
    'processing',
    'shipped',
    'out-for-delivery',
    'delivered',
    'cancelled',
  ];
  const rawStatus = String(data.status ?? 'placed');
  const orderStatus: OrderStatus = validStatuses.includes(rawStatus as OrderStatus)
    ? (rawStatus as OrderStatus)
    : 'placed';

  const razorpayPaymentId =
    typeof data.razorpayPaymentId === 'string' && data.razorpayPaymentId.trim()
      ? data.razorpayPaymentId.trim()
      : undefined;
  const refundId =
    typeof data.refundId === 'string' && data.refundId.trim()
      ? data.refundId.trim()
      : undefined;
  const paymentMethod: PreviewOrder['paymentMethod'] =
    data.paymentMethod === 'card' || data.paymentMethod === 'cod'
      ? data.paymentMethod
      : 'upi';

  const createdTs = formatStoreTimestamp(data.createdAt);
  const createdAtMs =
    typeof data.createdAtMs === 'number' && Number.isFinite(data.createdAtMs)
      ? data.createdAtMs
      : createdTs.ms;
  const updatedTs = formatStoreTimestamp(data.updatedAt);
  const updatedAt = updatedTs.label || undefined;

  let displayStatus = 'Preview Order Recorded';
  if (orderStatus === 'cancelled') {
    displayStatus = refundId ? 'Cancelled · Refunded' : 'Cancelled';
  } else if (razorpayPaymentId) {
    displayStatus = 'Payment Verified · Placed';
  } else if (paymentMethod === 'cod') {
    displayStatus = 'COD Order Recorded';
  }

  return {
    orderRef: String(data.orderRef ?? id),
    userId: String(data.userId ?? uid),
    createdAt: String(data.createdDateDisplay || createdTs.label || ''),
    createdAtMs,
    updatedAt,
    itemsCount: Number(data.itemsCount ?? 0),
    totalInr: Number(data.totalInr ?? 0),
    subtotalInr: Number(data.subtotalInr ?? data.totalInr ?? 0),
    shippingInr: Number(data.shippingInr ?? 0),
    discountInr: Number(data.discountInr ?? 0),
    promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
    orderStatus,
    status: displayStatus,
    deliveryMethod:
      data.deliveryMethod === 'express' ? 'express' : 'standard',
    deliveryLabel: String(data.deliveryLabel ?? 'Standard Courier'),
    deliveryEstimate: String(data.deliveryEstimate ?? '4–6 business days'),
    paymentMethod,
    paymentLabel: String(data.paymentLabel ?? 'Preview Selection'),
    paymentStatusLabel: String(
      data.paymentStatusLabel ?? 'Demonstration / Unpaid — No Real Payment Processed'
    ),
    razorpayOrderId:
      typeof data.razorpayOrderId === 'string' ? data.razorpayOrderId : undefined,
    razorpayPaymentId,
    refundId,
    giftCardCode: typeof data.giftCardCode === 'string' ? data.giftCardCode : undefined,
    giftCardAppliedInr:
      typeof data.giftCardAppliedInr === 'number' ? data.giftCardAppliedInr : undefined,
    loyaltyPointsApplied:
      typeof data.loyaltyPointsApplied === 'number' ? data.loyaltyPointsApplied : undefined,
    loyaltyDiscountInr:
      typeof data.loyaltyDiscountInr === 'number' ? data.loyaltyDiscountInr : undefined,
    customerName: String(data.customerName ?? ''),
    email: String(data.email ?? ''),
    phone: String(data.phone ?? ''),
    shippingAddress: data.shippingAddress as PreviewOrder['shippingAddress'],
    items: Array.isArray(data.items)
      ? (data.items as PreviewOrder['items'])
      : [],
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : undefined,
    trackingCarrier:
      typeof data.trackingCarrier === 'string' ? data.trackingCarrier : undefined,
    trackingNumber:
      typeof data.trackingNumber === 'string' ? data.trackingNumber : undefined,
  };
}

export async function fetchCustomerOrders(uid: string): Promise<PreviewOrder[]> {
  const path = `users/${uid}/orders`;
  try {
    const q = query(
      collection(db, 'users', uid, 'orders'),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapOrderDoc(d.id, d.data(), uid))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCustomerOrder(
  uid: string,
  order: PreviewOrder
): Promise<PreviewOrder> {
  const orderId = clip(order.orderRef, 64);
  const path = `users/${uid}/orders/${orderId}`;

  const shippingAddr = order.shippingAddress
    ? {
        line1: clip(order.shippingAddress.line1, 200),
        ...(order.shippingAddress.line2
          ? { line2: clip(order.shippingAddress.line2, 200) }
          : {}),
        city: clip(order.shippingAddress.city, 80),
        state: clip(order.shippingAddress.state, 80),
        postalCode: clip(order.shippingAddress.postalCode, 12),
        country: clip(order.shippingAddress.country || 'India', 60),
      }
    : {
        line1: 'Not supplied',
        city: 'India',
        state: 'India',
        postalCode: '000000',
        country: 'India',
      };

  const sanitizedItems = (order.items ?? []).slice(0, 20).map((item) => ({
    productId: clip(item.productId, 128),
    sku: clip(item.sku, 64),
    name: clip(item.name, 120),
    colorId: clip(item.colorId, 64),
    colorName: clip(item.colorName, 64),
    size: item.size,
    unitPriceInr: Number(item.unitPriceInr),
    quantity: Math.max(1, Math.min(50, Math.round(item.quantity))),
    image: item.image,
    ...(item.objectPosition ? { objectPosition: item.objectPosition } : {}),
    ...(item.filterClass ? { filterClass: item.filterClass } : {}),
  }));

  const subtotalInr = Math.max(0, Math.round(Number(order.subtotalInr ?? order.totalInr)));
  const shippingInr = Math.max(0, Math.round(Number(order.shippingInr ?? 0)));
  const discountInr = Math.min(subtotalInr, Math.max(0, Math.round(Number(order.discountInr ?? 0))));
  const computedTotalInr = Math.max(0, subtotalInr - discountInr + shippingInr);
  const resolvedPaymentStatusLabel = resolveOrderPaymentStatusLabel(order, computedTotalInr);

  try {
    const orderRefDoc = doc(db, 'users', uid, 'orders', orderId);
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(orderRefDoc);
      if (existingSnap.exists()) {
        // Idempotency guard: prevent silently overwriting an already-recorded order
        return;
      }
      tx.set(orderRefDoc, {
        orderRef: orderId,
        userId: uid,
        createdDateDisplay: clip(order.createdAt, 40),
        itemsCount: Math.max(1, Math.min(200, Math.round(order.itemsCount))),
        subtotalInr,
        shippingInr,
        discountInr,
        ...(order.promoCode ? { promoCode: clip(order.promoCode.toUpperCase(), 32) } : {}),
        totalInr: computedTotalInr,
        status: 'placed',
        deliveryMethod: order.deliveryMethod ?? 'standard',
        deliveryLabel: clip(order.deliveryLabel ?? 'Standard Courier', 80),
        deliveryEstimate: clip(order.deliveryEstimate ?? '4–6 business days', 80),
        paymentMethod: order.paymentMethod ?? 'upi',
        paymentLabel: clip(order.paymentLabel ?? 'UPI Selection', 80),
        paymentStatusLabel: clip(resolvedPaymentStatusLabel, 120),
        ...(order.razorpayOrderId ? { razorpayOrderId: clip(order.razorpayOrderId, 64) } : {}),
        ...(order.razorpayPaymentId ? { razorpayPaymentId: clip(order.razorpayPaymentId, 64) } : {}),
        ...(order.giftCardCode ? { giftCardCode: clip(order.giftCardCode.toUpperCase(), 40) } : {}),
        ...(typeof order.giftCardAppliedInr === 'number' && order.giftCardAppliedInr > 0
          ? { giftCardAppliedInr: Math.round(order.giftCardAppliedInr) }
          : {}),
        ...(typeof order.loyaltyPointsApplied === 'number' && order.loyaltyPointsApplied > 0
          ? { loyaltyPointsApplied: Math.floor(order.loyaltyPointsApplied) }
          : {}),
        ...(typeof order.loyaltyDiscountInr === 'number' && order.loyaltyDiscountInr > 0
          ? { loyaltyDiscountInr: Math.round(order.loyaltyDiscountInr) }
          : {}),
        customerName: clip(order.customerName ?? 'VANTA Client', 100),
        email: clip(order.email ?? '', 160),
        phone: sanitizePhone(order.phone ?? ''),
        shippingAddress: shippingAddr,
        items: sanitizedItems,
        ...(order.notes ? { notes: clip(order.notes, 300) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return {
      ...order,
      userId: uid,
      orderStatus: 'placed',
      subtotalInr,
      shippingInr,
      discountInr,
      totalInr: computedTotalInr,
      paymentStatusLabel: resolvedPaymentStatusLabel,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelCustomerOrder(uid: string, orderRef: string): Promise<void> {
  const path = `users/${uid}/orders/${orderRef}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'orders', orderRef), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

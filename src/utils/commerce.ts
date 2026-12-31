import {
  BagItem,
  CheckoutDraft,
  DeliveryMethodId,
  PaymentMethodId,
  PreviewOrderItem,
  Product,
  ProductColor,
} from '../types';

export const FREE_SHIPPING_THRESHOLD = 10000;

export interface DeliveryOption {
  id: DeliveryMethodId;
  label: string;
  estimate: string;
  description: string;
  baseCostInr: number;
  freeOverThreshold: boolean;
}

export const DELIVERY_OPTIONS: DeliveryOption[] = [
  {
    id: 'standard',
    label: 'Standard Courier',
    estimate: '4–6 business days',
    description: 'Tracked dispatch across India. Complimentary on orders ₹10,000 and above.',
    baseCostInr: 450,
    freeOverThreshold: true,
  },
  {
    id: 'express',
    label: 'Priority Air Dispatch',
    estimate: '2–3 business days',
    description: 'Expedited studio handling and insured air transit across metro pin codes.',
    baseCostInr: 750,
    freeOverThreshold: false,
  },
];

export interface PaymentOption {
  id: PaymentMethodId;
  label: string;
  subtitle: string;
  previewNote: string;
}

export const PAYMENT_OPTIONS: PaymentOption[] = [
  {
    id: 'upi',
    label: 'UPI',
    subtitle: 'Instant intent — simulated selection',
    previewNote: 'No UPI collect request or real debit is initiated in this preview.',
  },
  {
    id: 'card',
    label: 'Credit / Debit Card',
    subtitle: 'Visa, Mastercard, RuPay — simulated selection',
    previewNote: 'No card details are collected or transmitted in this frontend preview.',
  },
  {
    id: 'cod',
    label: 'Cash on Delivery',
    subtitle: 'Pay upon arrival — simulated selection',
    previewNote: 'Recorded locally as a demonstration preference only.',
  },
];

export interface ConfiguredPromoCode {
  code: string;
  label: string;
  discountRate: number;
}

// Intentionally empty: no active promo codes are configured in the catalog.
export const CONFIGURED_PROMO_CODES: Record<string, ConfiguredPromoCode> = {};

export function validatePromoCode(rawCode: string): {
  valid: boolean;
  normalized: string;
  message: string;
  promo?: ConfiguredPromoCode;
} {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return {
      valid: false,
      normalized,
      message: 'Enter a promotional code to validate.',
    };
  }
  const match = CONFIGURED_PROMO_CODES[normalized];
  if (!match) {
    return {
      valid: false,
      normalized,
      message:
        'Code not recognized. No active promotional codes are currently configured for Archive 04.',
    };
  }
  return {
    valid: true,
    normalized,
    message: `${match.label} applied.`,
    promo: match,
  };
}

export const DEFAULT_CHECKOUT_DRAFT: CheckoutDraft = {
  fullName: '',
  email: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
  deliveryMethod: 'standard',
  paymentMethod: 'upi',
  notes: '',
};

export interface EnrichedBagEntry {
  item: BagItem;
  product: Product;
  color: ProductColor;
  lineTotalInr: number;
}

export function enrichBagItems(bag: BagItem[], products: Product[]): EnrichedBagEntry[] {
  return bag
    .filter((item) => item.quantity > 0)
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const color = product.colors.find((c) => c.id === item.colorId) ?? product.colors[0];
      return {
        item,
        product,
        color,
        lineTotalInr: product.priceInr * item.quantity,
      };
    })
    .filter((entry): entry is EnrichedBagEntry => entry !== null);
}

export interface BagSummary {
  enrichedItems: EnrichedBagEntry[];
  totalUnits: number;
  subtotalInr: number;
  shippingInr: number;
  discountInr: number;
  grandTotalInr: number;
  remainingForFreeShipping: number;
  freeShippingProgressPct: number;
  deliveryOption: DeliveryOption;
}

export interface PromoValidationContext {
  enrichedItems?: EnrichedBagEntry[];
  isNewCustomer?: boolean;
  hasOtherDiscount?: boolean;
}

export function getEffectivePromotionStatus(
  promo: import('../types').PromotionRecord,
  nowMs = Date.now()
): import('../types').PromotionCampaignStatus {
  if (promo.campaignStatus === 'draft' || promo.campaignStatus === 'paused') {
    return promo.campaignStatus;
  }
  if (!promo.active) {
    return 'paused';
  }
  if (promo.expiresAt) {
    const expiryMs = Date.parse(promo.expiresAt);
    if (!Number.isNaN(expiryMs) && expiryMs + 86_399_000 < nowMs) {
      return 'expired';
    }
  }
  if (promo.startsAt) {
    const startMs = Date.parse(promo.startsAt);
    if (!Number.isNaN(startMs) && startMs > nowMs) {
      return 'scheduled';
    }
  }
  return 'active';
}

export function getMatchingPromotionsForProduct(
  product: Product,
  promotions: import('../types').PromotionRecord[]
): import('../types').PromotionRecord[] {
  return promotions.filter((promo) => {
    if (getEffectivePromotionStatus(promo) !== 'active') return false;
    if (typeof promo.maxUses === 'number' && promo.usedCount >= promo.maxUses) return false;
    const hasProdScope = Array.isArray(promo.productIds) && promo.productIds.length > 0;
    const hasColScope = Array.isArray(promo.collectionIds) && promo.collectionIds.length > 0;
    if (!hasProdScope && !hasColScope) return false;
    const matchProd = hasProdScope && promo.productIds!.includes(product.id);
    const matchCol =
      hasColScope &&
      Array.isArray(product.collectionIds) &&
      product.collectionIds.some((cid) => promo.collectionIds!.includes(cid));
    return matchProd || matchCol;
  });
}

export function validatePromotionRecord(
  promo: import('../types').PromotionRecord | null,
  subtotalInr: number,
  context?: PromoValidationContext
): {
  valid: boolean;
  message: string;
  discountInr: number;
  eligibleSubtotalInr: number;
} {
  if (!promo) {
    return {
      valid: false,
      message: 'Code not recognized. Check spelling or active promotions.',
      discountInr: 0,
      eligibleSubtotalInr: 0,
    };
  }
  const effectiveStatus = getEffectivePromotionStatus(promo);
  if (effectiveStatus === 'draft') {
    return {
      valid: false,
      message: `Code ${promo.code} is not yet published.`,
      discountInr: 0,
      eligibleSubtotalInr: 0,
    };
  }
  if (effectiveStatus === 'paused' || !promo.active) {
    return {
      valid: false,
      message: `Code ${promo.code} is currently paused or inactive.`,
      discountInr: 0,
      eligibleSubtotalInr: 0,
    };
  }
  if (effectiveStatus === 'scheduled') {
    return {
      valid: false,
      message: `Code ${promo.code} is scheduled to start on ${promo.startsAt}.`,
      discountInr: 0,
      eligibleSubtotalInr: 0,
    };
  }
  if (effectiveStatus === 'expired') {
    return {
      valid: false,
      message: `Code ${promo.code} has expired.`,
      discountInr: 0,
      eligibleSubtotalInr: 0,
    };
  }
  if (context?.hasOtherDiscount && promo.stackable === false) {
    return {
      valid: false,
      message: `Code ${promo.code} cannot be combined with another active discount.`,
      discountInr: 0,
      eligibleSubtotalInr: 0,
    };
  }
  if (typeof promo.maxUses === 'number' && promo.usedCount >= promo.maxUses) {
    return {
      valid: false,
      message: `Code ${promo.code} has reached its usage limit.`,
      discountInr: 0,
      eligibleSubtotalInr: 0,
    };
  }
  if (promo.customerEligibility === 'new' && context?.isNewCustomer === false) {
    return {
      valid: false,
      message: `Code ${promo.code} is restricted to first-time customers.`,
      discountInr: 0,
      eligibleSubtotalInr: 0,
    };
  }
  if (promo.customerEligibility === 'returning' && context?.isNewCustomer === true) {
    return {
      valid: false,
      message: `Code ${promo.code} is restricted to returning customers.`,
      discountInr: 0,
      eligibleSubtotalInr: 0,
    };
  }

  // Scope eligible subtotal if productIds or collectionIds are specified
  const hasProdScope = Array.isArray(promo.productIds) && promo.productIds.length > 0;
  const hasColScope = Array.isArray(promo.collectionIds) && promo.collectionIds.length > 0;
  let eligibleSubtotalInr = subtotalInr;

  if ((hasProdScope || hasColScope) && context?.enrichedItems) {
    eligibleSubtotalInr = context.enrichedItems.reduce((sum, entry) => {
      const matchProd = hasProdScope && promo.productIds!.includes(entry.product.id);
      const matchCol =
        hasColScope &&
        Array.isArray(entry.product.collectionIds) &&
        entry.product.collectionIds.some((cid) => promo.collectionIds!.includes(cid));
      return matchProd || matchCol ? sum + entry.lineTotalInr : sum;
    }, 0);

    if (eligibleSubtotalInr <= 0) {
      return {
        valid: false,
        message: `Code ${promo.code} does not apply to the items currently in your bag.`,
        discountInr: 0,
        eligibleSubtotalInr: 0,
      };
    }
  }

  if (eligibleSubtotalInr < promo.minOrderInr) {
    return {
      valid: false,
      message: `Minimum eligible order value for ${promo.code} is ₹${promo.minOrderInr.toLocaleString('en-IN')}.`,
      discountInr: 0,
      eligibleSubtotalInr,
    };
  }

  let discountInr =
    promo.discountType === 'percent'
      ? Math.round((eligibleSubtotalInr * promo.discountValue) / 100)
      : Math.round(promo.discountValue);
  if (typeof promo.maxDiscountInr === 'number' && promo.maxDiscountInr > 0) {
    discountInr = Math.min(discountInr, promo.maxDiscountInr);
  }
  discountInr = Math.min(discountInr, eligibleSubtotalInr);

  return {
    valid: true,
    message: `${promo.label} applied (−₹${discountInr.toLocaleString('en-IN')}).`,
    discountInr,
    eligibleSubtotalInr,
  };
}

export function computeBagSummary(
  bag: BagItem[],
  products: Product[],
  deliveryMethod: DeliveryMethodId = 'standard',
  discountRate = 0,
  options?: {
    appliedPromo?: import('../types').PromotionRecord | null;
    isNewCustomer?: boolean;
    freeShippingThresholdInr?: number;
    standardShippingInr?: number;
    expressShippingInr?: number;
  }
): BagSummary {
  const enrichedItems = enrichBagItems(bag, products);
  const totalUnits = enrichedItems.reduce((sum, entry) => sum + entry.item.quantity, 0);
  const subtotalInr = enrichedItems.reduce((sum, entry) => sum + entry.lineTotalInr, 0);
  const baseDelivery =
    DELIVERY_OPTIONS.find((opt) => opt.id === deliveryMethod) ?? DELIVERY_OPTIONS[0];

  const threshold = options?.freeShippingThresholdInr ?? FREE_SHIPPING_THRESHOLD;
  const effectiveCost =
    deliveryMethod === 'express'
      ? (options?.expressShippingInr ?? baseDelivery.baseCostInr)
      : (options?.standardShippingInr ?? baseDelivery.baseCostInr);

  const deliveryOption: DeliveryOption = {
    ...baseDelivery,
    baseCostInr: effectiveCost,
  };

  const shippingInr =
    subtotalInr === 0
      ? 0
      : deliveryOption.freeOverThreshold && subtotalInr >= threshold
        ? 0
        : effectiveCost;

  let discountInr = discountRate > 0 ? Math.round(subtotalInr * discountRate) : 0;
  if (options?.appliedPromo) {
    const check = validatePromotionRecord(options.appliedPromo, subtotalInr, {
      enrichedItems,
      isNewCustomer: options.isNewCustomer,
      hasOtherDiscount: discountInr > 0,
    });
    discountInr = check.valid ? check.discountInr : discountInr;
  }

  const grandTotalInr = Math.max(0, subtotalInr - discountInr + shippingInr);
  const remainingForFreeShipping = Math.max(0, threshold - subtotalInr);
  const freeShippingProgressPct =
    threshold > 0 ? Math.min(100, (subtotalInr / threshold) * 100) : 100;

  return {
    enrichedItems,
    totalUnits,
    subtotalInr,
    shippingInr,
    discountInr,
    grandTotalInr,
    remainingForFreeShipping,
    freeShippingProgressPct,
    deliveryOption,
  };
}

export function toOrderItems(enrichedItems: EnrichedBagEntry[]): PreviewOrderItem[] {
  return enrichedItems.map(({ item, product, color }) => ({
    productId: product.id,
    sku: product.sku,
    name: product.name,
    colorId: color.id,
    colorName: color.name,
    size: item.size,
    unitPriceInr: product.priceInr,
    quantity: item.quantity,
    image: product.primaryImage,
    objectPosition: product.primaryObjectPosition,
    filterClass: color.filterClass,
  }));
}

export type CheckoutFieldErrors = Partial<Record<keyof CheckoutDraft, string>>;

export function validateCheckoutDraft(draft: CheckoutDraft): CheckoutFieldErrors {
  const errors: CheckoutFieldErrors = {};

  if (!draft.fullName.trim() || draft.fullName.trim().length < 2) {
    errors.fullName = 'Please enter the recipient’s full name.';
  }

  const email = draft.email.trim();
  if (!email) {
    errors.email = 'An email address is required for your order summary.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  const phoneDigits = draft.phone.replace(/\D/g, '');
  if (!draft.phone.trim()) {
    errors.phone = 'A contact phone number is required for delivery updates.';
  } else if (phoneDigits.length < 10 || phoneDigits.length > 13) {
    errors.phone = 'Enter a valid 10-digit mobile number (optional country code).';
  }

  if (!draft.line1.trim() || draft.line1.trim().length < 5) {
    errors.line1 = 'Please provide a complete street address or building details.';
  }

  if (!draft.city.trim()) {
    errors.city = 'City is required.';
  }

  if (!draft.state.trim()) {
    errors.state = 'State or territory is required.';
  }

  const postalClean = draft.postalCode.replace(/\s+/g, '');
  if (!postalClean) {
    errors.postalCode = 'Postal / PIN code is required.';
  } else if (draft.country.trim().toLowerCase() === 'india' && !/^\d{6}$/.test(postalClean)) {
    errors.postalCode = 'Enter a valid 6-digit Indian PIN code.';
  } else if (postalClean.length < 4 || postalClean.length > 10) {
    errors.postalCode = 'Enter a valid postal code.';
  }

  if (!DELIVERY_OPTIONS.some((o) => o.id === draft.deliveryMethod)) {
    errors.deliveryMethod = 'Please choose a delivery method.';
  }

  if (!PAYMENT_OPTIONS.some((o) => o.id === draft.paymentMethod)) {
    errors.paymentMethod = 'Please choose a payment preference.';
  }

  return errors;
}

export function generateOrderReference(): string {
  const tsTail = Date.now().toString(36).toUpperCase().slice(-3);
  const randomDigits = Math.floor(100000 + Math.random() * 899999);
  return `VN-${tsTail}-${randomDigits}`;
}

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

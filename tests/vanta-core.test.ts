import test from 'node:test';
import assert from 'node:assert/strict';

import { PRODUCTS } from '../src/data/catalog';
import {
  generateOrderReference,
  computeBagSummary,
  DEFAULT_CHECKOUT_DRAFT,
  getEffectivePromotionStatus,
  validateCheckoutDraft,
  validatePromotionRecord,
} from '../src/utils/commerce';
import {
  buildAccountHash,
  buildAdminHash,
  buildCampaignHash,
  buildCollectionHash,
  buildProductHash,
  buildStylistHash,
  DEFAULT_COLLECTION_FILTERS,
  filterAndSortProducts,
  getColorFamily,
  getFitTags,
  getGsmTier,
  parseHashRoute,
} from '../src/utils/collectionRouting';
import {
  getCompleteTheLook,
  getFirstAvailableVariant,
  getOutfitSlotForProduct,
  getSimilarProducts,
  getVariantStockCount,
} from '../src/utils/recommendations';
import {
  mapOrderDoc,
  resolveOrderPaymentStatusLabel,
} from '../src/lib/customerStore';
import {
  getTryOnStatus,
  PRODUCT_CATEGORY_TO_TRYON,
  TRYON_MAX_UPLOAD_BYTES,
  TryOnServiceError,
  validateAndInspectImageBuffer,
} from '../server/tryOnService';
import type { BagItem, Product, PromotionRecord } from '../src/types';

function makeMinimalPngHeader(width: number, height: number): Buffer {
  const buf = Buffer.alloc(32, 0);
  // PNG signature
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  // IHDR chunk length & tag
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8; // bit depth
  buf[25] = 2; // color type
  return buf;
}

test('computeBagSummary calculates shipping thresholds, dynamic store settings, and promo discounts', () => {
  const hoodie = PRODUCTS.find((p) => p.category === 'hoodies')!;
  const tee = PRODUCTS.find((p) => p.category === 'tees')!;
  assert.ok(hoodie && tee);

  const emptySummary = computeBagSummary([], PRODUCTS, 'standard');
  assert.equal(emptySummary.subtotalInr, 0);
  assert.equal(emptySummary.shippingInr, 0);
  assert.equal(emptySummary.grandTotalInr, 0);

  const lowBag: BagItem[] = [
    { key: `${tee.id}__${tee.colors[0].id}__M`, productId: tee.id, colorId: tee.colors[0].id, size: 'M', quantity: 1 },
  ];
  const belowThreshold = computeBagSummary(lowBag, PRODUCTS, 'standard');
  assert.equal(belowThreshold.subtotalInr, tee.priceInr);
  assert.equal(belowThreshold.shippingInr, tee.priceInr >= 10000 ? 0 : 450);

  const customRates = computeBagSummary(lowBag, PRODUCTS, 'standard', 0, {
    freeShippingThresholdInr: tee.priceInr + 5000,
    standardShippingInr: 600,
    expressShippingInr: 950,
  });
  assert.equal(customRates.shippingInr, 600);
  assert.equal(customRates.remainingForFreeShipping, 5000);

  const expressSummary = computeBagSummary(
    [{ key: `${hoodie.id}__${hoodie.colors[0].id}__L`, productId: hoodie.id, colorId: hoodie.colors[0].id, size: 'L', quantity: 2 }],
    PRODUCTS,
    'express',
    0,
    { freeShippingThresholdInr: 10000, standardShippingInr: 450, expressShippingInr: 950 }
  );
  assert.equal(expressSummary.shippingInr, 950);
  assert.equal(expressSummary.totalUnits, 2);
});

test('validatePromotionRecord enforces status, dates, caps, eligibility, and product scoping', () => {
  const tee = PRODUCTS.find((p) => p.category === 'tees')!;
  const coat = PRODUCTS.find((p) => p.category === 'outerwear')!;

  const activePromo: PromotionRecord = {
    code: 'ARCHIVE10',
    label: 'Archive 10% Off',
    discountType: 'percent',
    discountValue: 10,
    minOrderInr: 3000,
    maxDiscountInr: 1500,
    usedCount: 0,
    active: true,
    campaignStatus: 'active',
    productIds: [tee.id],
  };

  assert.equal(getEffectivePromotionStatus(activePromo), 'active');
  assert.equal(getEffectivePromotionStatus({ ...activePromo, active: false }), 'paused');
  assert.equal(getEffectivePromotionStatus({ ...activePromo, campaignStatus: 'draft' }), 'draft');
  assert.equal(getEffectivePromotionStatus({ ...activePromo, expiresAt: '2020-01-01' }, Date.parse('2026-06-01')), 'expired');
  assert.equal(getEffectivePromotionStatus({ ...activePromo, startsAt: '2099-01-01' }, Date.parse('2026-06-01')), 'scheduled');

  const coatOnlySummary = computeBagSummary(
    [{ key: 'k1', productId: coat.id, colorId: coat.colors[0].id, size: 'M', quantity: 1 }],
    PRODUCTS,
    'standard'
  );
  const wrongItemCheck = validatePromotionRecord(activePromo, coatOnlySummary.subtotalInr, {
    enrichedItems: coatOnlySummary.enrichedItems,
  });
  assert.equal(wrongItemCheck.valid, false);

  const validBagSummary = computeBagSummary(
    [{ key: 'k2', productId: tee.id, colorId: tee.colors[0].id, size: 'M', quantity: 4 }],
    PRODUCTS,
    'standard',
    0,
    { appliedPromo: activePromo }
  );
  assert.ok(validBagSummary.discountInr > 0 && validBagSummary.discountInr <= 1500);

  const newCustomerOnly: PromotionRecord = {
    ...activePromo,
    productIds: undefined,
    customerEligibility: 'new',
  };
  assert.equal(validatePromotionRecord(newCustomerOnly, 10000, { isNewCustomer: false }).valid, false);
  assert.equal(validatePromotionRecord(newCustomerOnly, 10000, { isNewCustomer: true }).valid, true);
});

test('validateCheckoutDraft validates Indian PIN code, phone length, email, and international postal codes', () => {
  const validDraft = {
    ...DEFAULT_CHECKOUT_DRAFT,
    fullName: 'Aarav Mehta',
    email: 'aarav@example.com',
    phone: '+91 98200 11223',
    line1: '14 Kala Ghoda Lane, Fort',
    city: 'Mumbai',
    state: 'Maharashtra',
    postalCode: '400001',
    country: 'India',
  };
  assert.deepEqual(validateCheckoutDraft(validDraft), {});

  const badPin = validateCheckoutDraft({ ...validDraft, postalCode: '4000' });
  assert.ok(badPin.postalCode);

  const badPhone = validateCheckoutDraft({ ...validDraft, phone: '12345' });
  assert.ok(badPhone.phone);

  const badEmail = validateCheckoutDraft({ ...validDraft, email: 'invalid-email' });
  assert.ok(badEmail.email);

  const intlValid = validateCheckoutDraft({ ...validDraft, country: 'Japan', postalCode: '150-0001' });
  assert.deepEqual(intlValid, {});
});

test('collectionRouting builds and parses all storefront, account, stylist, and admin routes', () => {
  const colHash = buildCollectionHash({
    ...DEFAULT_COLLECTION_FILTERS,
    segment: 'men',
    category: 'outerwear',
    fits: ['oversized'],
    gsms: ['heavyweight'],
    colors: ['obsidian'],
    minPrice: 5000,
    maxPrice: 30000,
    sort: 'price-desc',
  });
  const parsedCol = parseHashRoute(colHash);
  assert.equal(parsedCol.view, 'collection');
  assert.equal(parsedCol.filters.segment, 'men');
  assert.equal(parsedCol.filters.category, 'outerwear');
  assert.deepEqual(parsedCol.filters.fits, ['oversized']);
  assert.deepEqual(parsedCol.filters.gsms, ['heavyweight']);
  assert.deepEqual(parsedCol.filters.colors, ['obsidian']);
  assert.equal(parsedCol.filters.minPrice, 5000);
  assert.equal(parsedCol.filters.maxPrice, 30000);
  assert.equal(parsedCol.filters.sort, 'price-desc');

  assert.deepEqual(parseHashRoute(buildProductHash('storm-flap-shell-coat', 'obsidian')), {
    view: 'product',
    filters: { ...DEFAULT_COLLECTION_FILTERS },
    productId: 'storm-flap-shell-coat',
    colorId: 'obsidian',
  });
  assert.equal(parseHashRoute(buildCampaignHash('aw26-monsoon')).campaignSlug, 'aw26-monsoon');
  assert.equal(parseHashRoute(buildAdminHash('inventory')).adminSection, 'inventory');
  assert.equal(parseHashRoute(buildAccountHash('order-detail', 'VN-DEMO-123456')).orderRef, 'VN-DEMO-123456');
  assert.equal(parseHashRoute(buildStylistHash('builder', 'rain coat')).stylistTab, 'builder');
  assert.equal(parseHashRoute('#bag?recover=tok_123').recoverToken, 'tok_123');
  assert.equal(parseHashRoute('#ref/vanta-vip').referralCode, 'VANTA-VIP');

  const coat = PRODUCTS.find((p) => p.id === 'storm-flap-shell-coat')!;
  assert.equal(getGsmTier(coat), 'heavyweight');
  assert.ok(getFitTags(coat).includes('oversized'));
  assert.equal(getColorFamily('Warm Bone'), 'warm-bone');

  const outerwearOnly = filterAndSortProducts(PRODUCTS, {
    ...DEFAULT_COLLECTION_FILTERS,
    category: 'outerwear',
    sort: 'price-asc',
  });
  assert.ok(outerwearOnly.length > 0);
  for (let i = 1; i < outerwearOnly.length; i++) {
    assert.ok(outerwearOnly[i].priceInr >= outerwearOnly[i - 1].priceInr);
  }
});

test('recommendations & variant stock tracking distinguish untracked catalog from zero-stock variants', () => {
  const base = PRODUCTS[0];
  assert.equal(getVariantStockCount(base, base.colors[0].id, 'M'), null);

  const trackedOutOfDefault: Product = {
    ...base,
    variantStock: {
      [`${base.colors[0].id}__M`]: 0,
      [`${base.colors[0].id}__L`]: 3,
    },
  };
  assert.equal(getVariantStockCount(trackedOutOfDefault, base.colors[0].id, 'M'), 0);
  assert.equal(getVariantStockCount(trackedOutOfDefault, base.colors[0].id, 'L'), 3);

  const picked = getFirstAvailableVariant(trackedOutOfDefault);
  assert.equal(picked.inStock, true);
  assert.equal(picked.size, 'L');

  const allZero: Product = {
    ...base,
    variantStock: { [`${base.colors[0].id}__M`]: 0 },
  };
  assert.equal(getFirstAvailableVariant(allZero).inStock, false);

  assert.equal(getOutfitSlotForProduct(base), 'outerwear');
  const complements = getCompleteTheLook(base, PRODUCTS, 3);
  assert.equal(complements.length, 3);
  assert.ok(complements.every((c) => c.id !== base.id));

  const similar = getSimilarProducts(base, PRODUCTS, 3);
  assert.equal(similar.length, 3);
  assert.ok(similar.every((s) => s.id !== base.id));
});

test('tryOnService validates image buffers, category eligibility, and server status safely without network calls', () => {
  assert.equal(PRODUCT_CATEGORY_TO_TRYON.outerwear, 'tops');
  assert.equal(PRODUCT_CATEGORY_TO_TRYON.hoodies, 'tops');
  assert.equal(PRODUCT_CATEGORY_TO_TRYON.tees, 'tops');
  assert.equal(PRODUCT_CATEGORY_TO_TRYON.trousers, 'bottoms');
  assert.equal(PRODUCT_CATEGORY_TO_TRYON.footwear, undefined);
  assert.equal(PRODUCT_CATEGORY_TO_TRYON.accessories, undefined);

  assert.throws(() => validateAndInspectImageBuffer(Buffer.alloc(0)), (err: unknown) => {
    return err instanceof TryOnServiceError && err.code === 'EMPTY_IMAGE' && err.status === 400;
  });

  assert.throws(
    () => validateAndInspectImageBuffer(Buffer.alloc(TRYON_MAX_UPLOAD_BYTES + 1, 0xaa)),
    (err: unknown) => err instanceof TryOnServiceError && err.code === 'IMAGE_TOO_LARGE' && err.status === 413
  );

  assert.throws(
    () => validateAndInspectImageBuffer(Buffer.from('not-an-image-file')),
    (err: unknown) => err instanceof TryOnServiceError && err.code === 'UNSUPPORTED_FORMAT'
  );

  assert.throws(
    () => validateAndInspectImageBuffer(makeMinimalPngHeader(128, 128)),
    (err: unknown) => err instanceof TryOnServiceError && err.code === 'IMAGE_TOO_SMALL'
  );

  assert.throws(
    () => validateAndInspectImageBuffer(makeMinimalPngHeader(5000, 5000)),
    (err: unknown) => err instanceof TryOnServiceError && err.code === 'IMAGE_TOO_LARGE_DIMENSIONS'
  );

  const validPng = validateAndInspectImageBuffer(makeMinimalPngHeader(512, 768));
  assert.equal(validPng.mimeType, 'image/png');
  assert.equal(validPng.width, 512);
  assert.equal(validPng.height, 768);

  const status = getTryOnStatus();
  assert.deepEqual(status.supportedProductCategories, ['outerwear', 'hoodies', 'tees', 'trousers']);
  assert.equal(status.maxUploadBytes, TRYON_MAX_UPLOAD_BYTES);
  assert.equal(status.minDimension, 256);
  assert.equal(status.maxDimension, 4096);
});

test('expanded Archive 04 catalog enforces unique IDs, SKUs, distinct primary photography, and schema-valid categories', () => {
  assert.equal(PRODUCTS.length, 17);
  const validCategories = new Set(['outerwear', 'hoodies', 'tees', 'trousers', 'footwear', 'accessories']);
  const ids = new Set<string>();
  const skus = new Set<string>();
  const primaryImages = new Set<string>();

  for (const product of PRODUCTS) {
    assert.ok(!ids.has(product.id), `Duplicate id: ${product.id}`);
    assert.ok(!skus.has(product.sku), `Duplicate sku: ${product.sku}`);
    assert.ok(!primaryImages.has(product.primaryImage), `Duplicate primaryImage on ${product.id}: ${product.primaryImage}`);
    assert.ok(validCategories.has(product.category), `Invalid category ${product.category} on ${product.id}`);
    assert.match(product.primaryImage, /^\/src\/assets\/images\/[a-zA-Z0-9_\-.]+$/);
    ids.add(product.id);
    skus.add(product.sku);
    primaryImages.add(product.primaryImage);
  }
});

test('customerStore preserves Razorpay, COD, Gift Card, promo, and loyalty fields across order create & read mapping', () => {
  const ref = generateOrderReference();
  assert.match(ref, /^VN-[A-Z0-9]{2,4}-\d{6}$/);

  assert.equal(
    resolveOrderPaymentStatusLabel(
      {
        paymentMethod: 'upi',
        razorpayOrderId: 'order_Test123456',
        razorpayPaymentId: 'pay_Test987654',
      },
      14900
    ),
    'Razorpay Verified (pay_Test987654)'
  );

  assert.equal(
    resolveOrderPaymentStatusLabel({ paymentMethod: 'cod' }, 14900),
    'Cash on Delivery — Pending Collection'
  );

  assert.equal(
    resolveOrderPaymentStatusLabel(
      {
        paymentMethod: 'upi',
        giftCardCode: 'VANTA-GIFT-5000',
        giftCardAppliedInr: 4900,
        paymentStatusLabel: 'Gift Card Settled — Zero Balance Due',
      },
      4900
    ),
    'Gift Card Settled — Zero Balance Due'
  );

  const mappedPaid = mapOrderDoc(
    ref,
    {
      orderRef: ref,
      userId: 'user_abc123',
      createdDateDisplay: '31 Dec 2026',
      itemsCount: 2,
      subtotalInr: 15000,
      shippingInr: 0,
      discountInr: 1500,
      promoCode: 'ARCHIVE10',
      totalInr: 13500,
      status: 'confirmed',
      deliveryMethod: 'standard',
      deliveryLabel: 'Standard Courier',
      deliveryEstimate: '4–6 business days',
      paymentMethod: 'card',
      paymentLabel: 'Credit / Debit Card · Razorpay (pay_Test987654)',
      paymentStatusLabel: 'Razorpay Verified (pay_Test987654)',
      razorpayOrderId: 'order_Test123456',
      razorpayPaymentId: 'pay_Test987654',
      giftCardCode: 'VANTA-GIFT-5000',
      giftCardAppliedInr: 2000,
      loyaltyPointsApplied: 500,
      loyaltyDiscountInr: 500,
      customerName: 'Piyush Singhal',
      email: 'piyush.singhal.2004@gmail.com',
      phone: '+919820011223',
      items: [],
    },
    'user_abc123'
  );

  assert.equal(mappedPaid.orderStatus, 'confirmed');
  assert.equal(mappedPaid.status, 'Payment Verified · Placed');
  assert.equal(mappedPaid.razorpayOrderId, 'order_Test123456');
  assert.equal(mappedPaid.razorpayPaymentId, 'pay_Test987654');
  assert.equal(mappedPaid.promoCode, 'ARCHIVE10');
  assert.equal(mappedPaid.giftCardCode, 'VANTA-GIFT-5000');
  assert.equal(mappedPaid.giftCardAppliedInr, 2000);
  assert.equal(mappedPaid.loyaltyPointsApplied, 500);
  assert.equal(mappedPaid.loyaltyDiscountInr, 500);
  assert.equal(mappedPaid.paymentStatusLabel, 'Razorpay Verified (pay_Test987654)');
});


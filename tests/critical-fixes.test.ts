import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import {
  getHeldGiftCardInr,
  getHeldLoyaltyPoints,
  getHeldVariantQuantity,
  releaseOrderReservation,
  reserveOrderResources,
} from '../server/inventoryReservation';
import {
  PaymentServiceError,
  verifyAndProcessRazorpayWebhook,
} from '../server/paymentService';
import {
  signUnsubscribeToken,
  verifyUnsubscribeToken,
} from '../server/emailService';
import {
  runAbandonedCartRecoveryBatch,
  verifyCronSecretHeader,
} from '../server/schedulerService';

test('inventoryReservation prevents concurrent overselling, gift card double-spend, and loyalty double-spend', () => {
  const orderA = `VN-TEST-A-${Date.now()}`;
  const orderB = `VN-TEST-B-${Date.now()}`;
  const orderC = `VN-TEST-C-${Date.now()}`;
  const productId = `test-coat-${Date.now()}`;
  const gcCode = `VGC-TEST-${Date.now().toString(36).toUpperCase()}`;
  const uid = `uid-test-${Date.now()}`;

  const r1 = reserveOrderResources({
    orderRef: orderA,
    userId: uid,
    items: [{ productId, colorId: 'obsidian', size: 'M', quantity: 2, baseStock: 3 }],
    giftCardCode: gcCode,
    giftCardAvailableInr: 1500,
    giftCardHoldInr: 1000,
    loyaltyAvailablePoints: 500,
    loyaltyPointsHold: 400,
  });
  assert.equal(r1.ok, true);
  assert.equal(getHeldVariantQuantity(productId, 'obsidian', 'M'), 2);
  assert.equal(getHeldGiftCardInr(gcCode), 1000);
  assert.equal(getHeldLoyaltyPoints(uid), 400);

  // Oversell attempt fails
  const r2 = reserveOrderResources({
    orderRef: orderB,
    userId: 'other-user',
    items: [{ productId, colorId: 'obsidian', size: 'M', quantity: 2, baseStock: 3 }],
  });
  assert.equal(r2.ok, false);
  assert.equal(r2.code, 'INSUFFICIENT_STOCK');

  // Gift card double-spend fails
  const r3 = reserveOrderResources({
    orderRef: orderB,
    userId: 'other-user',
    items: [{ productId, colorId: 'obsidian', size: 'M', quantity: 1, baseStock: 3 }],
    giftCardCode: gcCode,
    giftCardAvailableInr: 1500,
    giftCardHoldInr: 600,
  });
  assert.equal(r3.ok, false);
  assert.equal(r3.code, 'GIFT_CARD_RESERVED');

  // Loyalty double-spend fails
  const r4 = reserveOrderResources({
    orderRef: orderC,
    userId: uid,
    items: [{ productId, colorId: 'obsidian', size: 'M', quantity: 1, baseStock: 3 }],
    loyaltyAvailablePoints: 500,
    loyaltyPointsHold: 200,
  });
  assert.equal(r4.ok, false);
  assert.equal(r4.code, 'LOYALTY_RESERVED');

  // Idempotent repeat for same orderRef succeeds
  const r1Again = reserveOrderResources({
    orderRef: orderA,
    userId: uid,
    items: [{ productId, colorId: 'obsidian', size: 'M', quantity: 2, baseStock: 3 }],
  });
  assert.equal(r1Again.ok, true);

  // Release restores capacity
  assert.equal(releaseOrderReservation(orderA, uid), true);
  assert.equal(getHeldVariantQuantity(productId, 'obsidian', 'M'), 0);
  assert.equal(getHeldGiftCardInr(gcCode), 0);
  assert.equal(getHeldLoyaltyPoints(uid), 0);

  const rAfterRelease = reserveOrderResources({
    orderRef: orderB,
    userId: 'other-user',
    items: [{ productId, colorId: 'obsidian', size: 'M', quantity: 3, baseStock: 3 }],
    giftCardCode: gcCode,
    giftCardAvailableInr: 1500,
    giftCardHoldInr: 1500,
  });
  assert.equal(rAfterRelease.ok, true);
  releaseOrderReservation(orderB, 'other-user');
});

test('verifyAndProcessRazorpayWebhook validates raw-body HMAC signature and deduplicates replayed events', () => {
  const prevSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_secret_1234567890';
  try {
    const rawBody = Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: `pay_test_${Date.now()}`,
              order_id: `order_test_${Date.now()}`,
              status: 'captured',
              amount: 1290000,
            },
          },
        },
      }),
      'utf8'
    );
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    assert.throws(
      () => verifyAndProcessRazorpayWebhook(rawBody, '00'.repeat(32), 'evt_bad_1'),
      (err: unknown) => err instanceof PaymentServiceError && err.status === 401
    );

    const eventId = `evt_test_${Date.now()}`;
    const first = verifyAndProcessRazorpayWebhook(rawBody, validSig, eventId);
    assert.equal(first.duplicate, false);
    assert.equal(first.event, 'payment.captured');

    const replay = verifyAndProcessRazorpayWebhook(rawBody, validSig, eventId);
    assert.equal(replay.duplicate, true);
    assert.equal(replay.status, 'already_processed');
  } finally {
    if (prevSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = prevSecret;
  }
});

test('emailService unsubscribe tokens validate authentic emails and reject tampering', () => {
  const secret = 'test_unsubscribe_secret_key_abcdef';
  const email = 'client@vanta.example';
  const token = signUnsubscribeToken(email, secret);
  assert.equal(verifyUnsubscribeToken(token, secret), email);
  assert.equal(verifyUnsubscribeToken(`${token}x`, secret), null);
  assert.equal(verifyUnsubscribeToken(token, 'wrong_secret_key_abcdef'), null);
});

test('schedulerService verifies CRON_SECRET and skips non-consent, converted, and active carts', async () => {
  const prevCron = process.env.CRON_SECRET;
  process.env.CRON_SECRET = 'cron_secret_test_value_123456';
  try {
    assert.equal(verifyCronSecretHeader('cron_secret_test_value_123456'), true);
    assert.equal(verifyCronSecretHeader('wrong_secret'), false);
    assert.equal(verifyCronSecretHeader(undefined), false);

    const oldMs = Date.now() - 48 * 3_600_000;
    const recentMs = Date.now() - 2 * 3_600_000;
    const batch = await runAbandonedCartRecoveryBatch({
      dryRun: true,
      inactiveAfterHours: 24,
      baseUrl: 'https://vanta.example',
      recoverySecret: 'test_recovery_secret_key',
      carts: [
        {
          id: 'c_eligible',
          email: 'ok@example.com',
          items: [{ key: 'k1', productId: 'p1', colorId: 'obsidian', size: 'M', quantity: 1 }],
          subtotalInr: 5000,
          marketingConsent: true,
          converted: false,
          lastActiveMs: oldMs,
        },
        {
          id: 'c_no_consent',
          email: 'noconsent@example.com',
          items: [{ key: 'k1', productId: 'p1', colorId: 'obsidian', size: 'M', quantity: 1 }],
          subtotalInr: 5000,
          marketingConsent: false,
          converted: false,
          lastActiveMs: oldMs,
        },
        {
          id: 'c_converted',
          email: 'done@example.com',
          items: [{ key: 'k1', productId: 'p1', colorId: 'obsidian', size: 'M', quantity: 1 }],
          subtotalInr: 5000,
          marketingConsent: true,
          converted: true,
          lastActiveMs: oldMs,
        },
        {
          id: 'c_active',
          email: 'recent@example.com',
          items: [{ key: 'k1', productId: 'p1', colorId: 'obsidian', size: 'M', quantity: 1 }],
          subtotalInr: 5000,
          marketingConsent: true,
          converted: false,
          lastActiveMs: recentMs,
        },
      ],
    });

    assert.equal(batch.dryRun, true);
    assert.equal(batch.evaluated, 4);
    assert.equal(batch.eligible, 1);
    assert.equal(batch.skipped, 3);
    assert.equal(batch.results.find((r) => r.cartId === 'c_eligible')?.outcome, 'would-send');
    assert.equal(batch.results.find((r) => r.cartId === 'c_no_consent')?.outcome, 'skipped-no-consent');
    assert.equal(batch.results.find((r) => r.cartId === 'c_converted')?.outcome, 'skipped-converted');
    assert.equal(batch.results.find((r) => r.cartId === 'c_active')?.outcome, 'skipped-active');
  } finally {
    if (prevCron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevCron;
  }
});

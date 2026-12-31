import test from 'node:test';
import assert from 'node:assert/strict';

import { cleanEnv } from '../server/env';
import { verifyCronSecretHeader, isCronSecretConfigured } from '../server/schedulerService';
import { mapOrderDoc } from '../src/lib/customerStore';
import { parseLocationRoute } from '../src/utils/collectionRouting';

test('cleanEnv strips surrounding whitespace and matching or mixed quotes safely', () => {
  assert.equal(cleanEnv(undefined), '');
  assert.equal(cleanEnv(''), '');
  assert.equal(cleanEnv('   '), '');
  assert.equal(cleanEnv('rzp_test_1234567890'), 'rzp_test_1234567890');
  assert.equal(cleanEnv('"rzp_test_1234567890"'), 'rzp_test_1234567890');
  assert.equal(cleanEnv("'rzp_test_1234567890'"), 'rzp_test_1234567890');
  assert.equal(cleanEnv('  "rzp_test_1234567890"  '), 'rzp_test_1234567890');
  assert.equal(cleanEnv('  \'rzp_test_1234567890\'  '), 'rzp_test_1234567890');
  assert.equal(cleanEnv('piyush.singhal.2004@gmail.com'), 'piyush.singhal.2004@gmail.com');
  assert.equal(cleanEnv('"piyush.singhal.2004@gmail.com"'), 'piyush.singhal.2004@gmail.com');
});

test('verifyCronSecretHeader handles cleanEnv-wrapped secrets and constant-time comparison', () => {
  const prevCron = process.env.CRON_SECRET;
  process.env.CRON_SECRET = '"vanta-cron-secret-32-chars-long-audit"';

  try {
    assert.equal(isCronSecretConfigured(), true);
    assert.equal(verifyCronSecretHeader('vanta-cron-secret-32-chars-long-audit'), true);
    assert.equal(verifyCronSecretHeader(' vanta-cron-secret-32-chars-long-audit '), true);
    assert.equal(verifyCronSecretHeader('wrong-secret'), false);
    assert.equal(verifyCronSecretHeader(''), false);
    assert.equal(verifyCronSecretHeader(undefined), false);
  } finally {
    if (prevCron !== undefined) {
      process.env.CRON_SECRET = prevCron;
    } else {
      delete process.env.CRON_SECRET;
    }
  }
});

test('mapOrderDoc extracts createdAtMs from Firestore timestamp objects or fallback numbers', () => {
  const sampleTimestamp = {
    toDate: () => new Date('2026-12-31T04:00:00Z'),
  };

  const orderWithTimestamp = mapOrderDoc(
    'VN-1001',
    {
      orderRef: 'VN-1001',
      userId: 'user_test_1',
      createdAt: sampleTimestamp,
      itemsCount: 1,
      totalInr: 9500,
    },
    'user_test_1'
  );

  assert.equal(orderWithTimestamp.orderRef, 'VN-1001');
  assert.equal(orderWithTimestamp.createdAtMs, new Date('2026-12-31T04:00:00Z').getTime());

  const orderWithExplicitMs = mapOrderDoc(
    'VN-1002',
    {
      orderRef: 'VN-1002',
      userId: 'user_test_1',
      createdAtMs: 1798689600000,
      createdDateDisplay: '31 Dec 2026',
      itemsCount: 2,
      totalInr: 18000,
    },
    'user_test_1'
  );

  assert.equal(orderWithExplicitMs.createdAtMs, 1798689600000);
  assert.equal(orderWithExplicitMs.createdAt, '31 Dec 2026');
});

test('parseLocationRoute parses support routing with order query parameter', () => {
  const supportRoute = parseLocationRoute('/contact', '?order=VN-TEST-123456', '');
  assert.equal(supportRoute.view, 'contact');
  assert.equal(supportRoute.orderRef, 'VN-TEST-123456');

  const legacySupportHash = parseLocationRoute('/', '', '#contact?order=VN-LEGACY-789012');
  assert.equal(legacySupportHash.view, 'contact');
  assert.equal(legacySupportHash.orderRef, 'VN-LEGACY-789012');
});

test('admin helpers derive variant keys, total stock, and sanitize promo codes correctly', async () => {
  const { buildVariantKey, deriveTotalStock, sanitizePromoCode } = await import('../src/lib/adminStore');
  const { BOOTSTRAP_ADMIN_EMAIL } = await import('../src/data/storeDefaults');

  assert.equal(BOOTSTRAP_ADMIN_EMAIL, 'piyush.singhal.2004@gmail.com');
  assert.equal(sanitizePromoCode('  archive-50!  '), 'ARCHIVE-50');
  assert.equal(sanitizePromoCode('vanta_vip_2026'), 'VANTA_VIP_2026');
  assert.equal(buildVariantKey('obsidian', 'M'), 'obsidian__M');
  assert.equal(
    deriveTotalStock({
      'obsidian__S': 5,
      'obsidian__M': 10,
      'obsidian__L': 0,
      'charcoal__M': -2,
    }),
    15
  );
});


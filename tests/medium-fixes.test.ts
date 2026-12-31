import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getKvStoreStatus,
  isDistributedKvConfigured,
  isNewsletterEmailSuppressed,
  kvDelete,
  kvGetJson,
  kvIncrementRateLimit,
  kvSetJson,
  suppressNewsletterEmail,
} from '../server/kvStore';
import {
  hashToCleanPath,
  parseLocationRoute,
} from '../src/utils/collectionRouting';

test('kvStore falls back cleanly to in-memory cache when Upstash env vars are unset', async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;

  try {
    assert.equal(isDistributedKvConfigured(), false);
    assert.deepEqual(getKvStoreStatus(), { configured: false, backend: 'memory' });

    const key = `test:kv:${Date.now()}`;
    assert.equal(await kvGetJson(key), null);

    await kvSetJson(key, { hello: 'vanta', count: 4 }, 60);
    assert.deepEqual(await kvGetJson<{ hello: string; count: number }>(key), {
      hello: 'vanta',
      count: 4,
    });

    await kvDelete(key);
    assert.equal(await kvGetJson(key), null);
  } finally {
    if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
  }
});

test('kvIncrementRateLimit enforces maxRequests per window and returns retryAfterSec', async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;

  try {
    const bucketKey = `test:rl:${Date.now()}`;
    const r1 = await kvIncrementRateLimit(bucketKey, 2, 10_000);
    const r2 = await kvIncrementRateLimit(bucketKey, 2, 10_000);
    const r3 = await kvIncrementRateLimit(bucketKey, 2, 10_000);

    assert.equal(r1.allowed, true);
    assert.equal(r1.count, 1);
    assert.equal(r2.allowed, true);
    assert.equal(r2.count, 2);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSec >= 1);
  } finally {
    if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
  }
});

test('suppressNewsletterEmail normalizes case/whitespace and blocks suppressed addresses', async () => {
  const email = `OptOut.Test.${Date.now()}@Example.com`;
  assert.equal(await isNewsletterEmailSuppressed(email), false);

  await suppressNewsletterEmail(`  ${email.toUpperCase()}  `);
  assert.equal(await isNewsletterEmailSuppressed(email.toLowerCase()), true);
  assert.equal(await isNewsletterEmailSuppressed(`other.${Date.now()}@example.com`), false);
});

test('hashToCleanPath converts legacy hash URLs into clean History API paths', () => {
  assert.equal(hashToCleanPath(''), '/');
  assert.equal(hashToCleanPath('#'), '/');
  assert.equal(hashToCleanPath('#/'), '/');
  assert.equal(hashToCleanPath('#product/storm-flap-shell-coat?color=obsidian'), '/product/storm-flap-shell-coat?color=obsidian');
  assert.equal(hashToCleanPath('#collection/outerwear?segment=women&sort=price-asc'), '/collection/outerwear?segment=women&sort=price-asc');
  assert.equal(hashToCleanPath('#account/orders/VN-1024'), '/account/orders/VN-1024');
});

test('parseLocationRoute supports clean paths, legacy hash priority, and home anchors', () => {
  // Home
  assert.equal(parseLocationRoute('/').view, 'home');
  assert.equal(parseLocationRoute('/index.html').view, 'home');

  // Clean product path with query
  const prod = parseLocationRoute('/product/storm-flap-shell-coat', '?color=obsidian', '');
  assert.equal(prod.view, 'product');
  assert.equal(prod.productId, 'storm-flap-shell-coat');
  assert.equal(prod.colorId, 'obsidian');

  // Clean collection path with filters
  const col = parseLocationRoute('/collection/outerwear', '?segment=men&fit=oversized&sort=newest', '');
  assert.equal(col.view, 'collection');
  assert.equal(col.filters.category, 'outerwear');
  assert.equal(col.filters.segment, 'men');
  assert.deepEqual(col.filters.fits, ['oversized']);
  assert.equal(col.filters.sort, 'newest');

  // Clean campaign path
  const camp = parseLocationRoute('/campaign/monolith-aw26', '', '');
  assert.equal(camp.view, 'campaign');
  assert.equal(camp.campaignSlug, 'monolith-aw26');

  // Legacy hash route still takes precedence for old bookmarks / emails
  const legacy = parseLocationRoute('/', '', '#product/heavyweight-box-tee?color=warm-bone');
  assert.equal(legacy.view, 'product');
  assert.equal(legacy.productId, 'heavyweight-box-tee');
  assert.equal(legacy.colorId, 'warm-bone');

  // Home section anchor
  const section = parseLocationRoute('/', '', '#manifesto');
  assert.equal(section.view, 'home');
  assert.equal(section.section, 'manifesto');

  // Dedicated legal routes and legacy aliases
  const privacy = parseLocationRoute('/legal/privacy', '', '');
  assert.equal(privacy.view, 'legal');
  assert.equal(privacy.legalDocument, 'privacy');

  const terms = parseLocationRoute('/terms', '', '');
  assert.equal(terms.view, 'legal');
  assert.equal(terms.legalDocument, 'terms');

  const refunds = parseLocationRoute('/legal/cancellations-refunds', '', '');
  assert.equal(refunds.view, 'legal');
  assert.equal(refunds.legalDocument, 'cancellations-refunds');

  const cookies = parseLocationRoute('/legal/cookies', '', '');
  assert.equal(cookies.view, 'legal');
  assert.equal(cookies.legalDocument, 'cookies');
});

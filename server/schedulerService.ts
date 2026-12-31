import crypto from 'node:crypto';
import { cleanEnv } from './env';
import { isEmailServiceConfigured, sendAbandonedCartRecoveryEmail } from './emailService';

export interface SchedulerStatus {
  configured: boolean;
  cronSecretSet: boolean;
  emailReady: boolean;
  lastRunAt: string | null;
  lastRunSummary: {
    evaluated: number;
    sent: number;
    skipped: number;
    failed: number;
  } | null;
}

export interface AbandonedCartCandidate {
  id: string;
  email: string;
  customerName?: string;
  items: {
    key: string;
    productId: string;
    colorId: string;
    size: string;
    quantity: number;
  }[];
  subtotalInr: number;
  marketingConsent: boolean;
  converted: boolean;
  lastActiveMs: number;
  promoCode?: string;
}

const COOLDOWN_MS = 24 * 60 * 60_000;
const sentCooldownMap = new Map<string, number>();

let lastRunAt: string | null = null;
let lastRunSummary: SchedulerStatus['lastRunSummary'] = null;

export function isCronSecretConfigured(): boolean {
  const s = cleanEnv(process.env.CRON_SECRET);
  return s.length >= 16;
}

export function isSchedulerConfigured(): boolean {
  return isCronSecretConfigured() && isEmailServiceConfigured();
}

export function verifyCronSecretHeader(provided: string | undefined): boolean {
  const expected = cleanEnv(process.env.CRON_SECRET);
  if (expected.length < 16 || !provided) return false;
  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getSchedulerStatus(): SchedulerStatus {
  return {
    configured: isSchedulerConfigured(),
    cronSecretSet: isCronSecretConfigured(),
    emailReady: isEmailServiceConfigured(),
    lastRunAt,
    lastRunSummary,
  };
}

export async function runAbandonedCartRecoveryBatch(params: {
  carts: AbandonedCartCandidate[];
  inactiveAfterHours?: number;
  baseUrl: string;
  recoverySecret: string;
  dryRun?: boolean;
}): Promise<{
  dryRun: boolean;
  emailConfigured: boolean;
  evaluated: number;
  eligible: number;
  sent: number;
  skipped: number;
  failed: number;
  results: { cartId: string; outcome: 'would-send' | 'sent' | 'skipped-no-consent' | 'skipped-converted' | 'skipped-active' | 'skipped-cooldown' | 'not-configured' | 'failed'; reason?: string }[];
}> {
  const now = Date.now();
  const thresholdMs = Math.max(1, Math.min(720, Number(params.inactiveAfterHours ?? 24))) * 3_600_000;
  const emailConfigured = isEmailServiceConfigured();

  for (const [k, exp] of sentCooldownMap.entries()) {
    if (now >= exp) sentCooldownMap.delete(k);
  }

  let eligible = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;
  const results: {
    cartId: string;
    outcome: 'would-send' | 'sent' | 'skipped-no-consent' | 'skipped-converted' | 'skipped-active' | 'skipped-cooldown' | 'not-configured' | 'failed';
    reason?: string;
  }[] = [];

  for (const cart of params.carts.slice(0, 100)) {
    if (cart.converted) {
      skipped += 1;
      results.push({ cartId: cart.id, outcome: 'skipped-converted' });
      continue;
    }
    if (!cart.marketingConsent || !cart.email) {
      skipped += 1;
      results.push({ cartId: cart.id, outcome: 'skipped-no-consent' });
      continue;
    }
    if (now - cart.lastActiveMs < thresholdMs) {
      skipped += 1;
      results.push({ cartId: cart.id, outcome: 'skipped-active' });
      continue;
    }
    if (sentCooldownMap.has(cart.id)) {
      skipped += 1;
      results.push({ cartId: cart.id, outcome: 'skipped-cooldown' });
      continue;
    }

    eligible += 1;
    if (params.dryRun) {
      results.push({ cartId: cart.id, outcome: 'would-send' });
      continue;
    }

    if (!emailConfigured) {
      skipped += 1;
      results.push({
        cartId: cart.id,
        outcome: 'not-configured',
        reason: 'RESEND_API_KEY and RESEND_FROM_EMAIL are not configured.',
      });
      continue;
    }

    const payloadObj = {
      v: 1,
      exp: now + 7 * 86_400_000,
      items: cart.items.slice(0, 20),
    };
    const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', params.recoverySecret).update(payloadB64).digest('base64url');
    const recoveryUrl = `${params.baseUrl.replace(/\/+$/, '')}/#bag?recover=${encodeURIComponent(`${payloadB64}.${sig}`)}`;

    const emailRes = await sendAbandonedCartRecoveryEmail({
      to: cart.email,
      customerName: cart.customerName,
      recoveryUrl,
      itemsCount: cart.items.reduce((sum, i) => sum + Math.max(1, i.quantity), 0),
      subtotalInr: cart.subtotalInr,
      promoCode: cart.promoCode,
      baseUrl: params.baseUrl,
      secret: params.recoverySecret,
    });

    if (emailRes.delivered) {
      sent += 1;
      sentCooldownMap.set(cart.id, now + COOLDOWN_MS);
      results.push({ cartId: cart.id, outcome: 'sent' });
    } else {
      failed += 1;
      results.push({ cartId: cart.id, outcome: 'failed', reason: emailRes.error || emailRes.message });
    }
  }

  lastRunAt = new Date().toISOString();
  lastRunSummary = { evaluated: params.carts.length, sent, skipped, failed };

  return {
    dryRun: Boolean(params.dryRun),
    emailConfigured,
    evaluated: params.carts.length,
    eligible,
    sent,
    skipped,
    failed,
    results,
  };
}

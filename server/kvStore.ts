import crypto from 'node:crypto';
import { cleanEnv } from './env';

export interface KvStoreStatus {
  configured: boolean;
  backend: 'upstash-redis' | 'memory';
}

const memoryKv = new Map<string, { value: string; expiresAt: number }>();
const memoryRates = new Map<string, { count: number; resetAt: number }>();
const MEMORY_MAX_ENTRIES = 2000;
const KV_TIMEOUT_MS = 2500;

function getUpstashConfig(): { url: string; token: string } | null {
  const url = cleanEnv(process.env.UPSTASH_REDIS_REST_URL).replace(/\/+$/, '');
  const token = cleanEnv(process.env.UPSTASH_REDIS_REST_TOKEN);
  if (!url || !token || !/^https:\/\//i.test(url)) return null;
  return { url, token };
}

export function isDistributedKvConfigured(): boolean {
  return getUpstashConfig() !== null;
}

export function getKvStoreStatus(): KvStoreStatus {
  const distributed = isDistributedKvConfigured();
  return {
    configured: distributed,
    backend: distributed ? 'upstash-redis' : 'memory',
  };
}

function pruneMemory(): void {
  const now = Date.now();
  for (const [k, v] of memoryKv.entries()) {
    if (now >= v.expiresAt) memoryKv.delete(k);
  }
  while (memoryKv.size > MEMORY_MAX_ENTRIES) {
    const oldest = memoryKv.keys().next().value;
    if (!oldest) break;
    memoryKv.delete(oldest);
  }
  for (const [k, v] of memoryRates.entries()) {
    if (now >= v.resetAt) memoryRates.delete(k);
  }
  while (memoryRates.size > MEMORY_MAX_ENTRIES) {
    const oldest = memoryRates.keys().next().value;
    if (!oldest) break;
    memoryRates.delete(oldest);
  }
}

setInterval(pruneMemory, 120_000).unref();

async function upstashCommand(command: (string | number)[]): Promise<unknown> {
  const cfg = getUpstashConfig();
  if (!cfg) return undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), KV_TIMEOUT_MS);
  try {
    const resp = await fetch(cfg.url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
    });
    if (!resp.ok) return undefined;
    const data = (await resp.json()) as { result?: unknown; error?: string };
    if (data.error) return undefined;
    return data.result;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

export async function kvGetJson<T>(key: string): Promise<T | null> {
  const now = Date.now();
  const local = memoryKv.get(key);
  if (local) {
    if (now < local.expiresAt) {
      try {
        return JSON.parse(local.value) as T;
      } catch {
        memoryKv.delete(key);
      }
    } else {
      memoryKv.delete(key);
    }
  }

  if (!isDistributedKvConfigured()) return null;
  const raw = await upstashCommand(['GET', key]);
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const parsed = JSON.parse(raw) as T;
    // Short L1 cache to reduce Redis RTT within the same instance
    memoryKv.set(key, { value: raw, expiresAt: now + 30_000 });
    return parsed;
  } catch {
    return null;
  }
}

export async function kvSetJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));
  const serialized = JSON.stringify(value);
  if (memoryKv.size >= MEMORY_MAX_ENTRIES) pruneMemory();
  memoryKv.set(key, {
    value: serialized,
    expiresAt: Date.now() + safeTtl * 1000,
  });

  if (isDistributedKvConfigured()) {
    await upstashCommand(['SET', key, serialized, 'EX', safeTtl]);
  }
}

export async function kvDelete(key: string): Promise<void> {
  memoryKv.delete(key);
  if (isDistributedKvConfigured()) {
    await upstashCommand(['DEL', key]);
  }
}

export async function kvIncrementRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; count: number; retryAfterSec: number }> {
  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const redisKey = `rl:${key}`;

  if (isDistributedKvConfigured()) {
    const countRaw = await upstashCommand(['INCR', redisKey]);
    if (typeof countRaw === 'number' && Number.isFinite(countRaw)) {
      if (countRaw === 1) {
        await upstashCommand(['EXPIRE', redisKey, windowSec]);
      }
      if (countRaw > maxRequests) {
        const ttlRaw = await upstashCommand(['TTL', redisKey]);
        const retryAfterSec =
          typeof ttlRaw === 'number' && ttlRaw > 0 ? Math.ceil(ttlRaw) : windowSec;
        return { allowed: false, count: countRaw, retryAfterSec };
      }
      return { allowed: true, count: countRaw, retryAfterSec: 0 };
    }
    // Fall through to in-memory limiter if Upstash is momentarily unreachable
  }

  const now = Date.now();
  const bucket = memoryRates.get(key);
  if (!bucket || now >= bucket.resetAt) {
    memoryRates.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, count: 1, retryAfterSec: 0 };
  }
  if (bucket.count >= maxRequests) {
    return {
      allowed: false,
      count: bucket.count,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  bucket.count += 1;
  return { allowed: true, count: bucket.count, retryAfterSec: 0 };
}

function hashEmailForKey(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 32);
}

const SUPPRESSION_TTL_SECONDS = 365 * 24 * 60 * 60; // 1 year

export async function suppressNewsletterEmail(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  const key = `unsub:${hashEmailForKey(normalized)}`;
  await kvSetJson(key, { suppressedAt: Date.now() }, SUPPRESSION_TTL_SECONDS);
}

export async function isNewsletterEmailSuppressed(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const key = `unsub:${hashEmailForKey(normalized)}`;
  const entry = await kvGetJson<{ suppressedAt?: number }>(key);
  return Boolean(entry?.suppressedAt);
}

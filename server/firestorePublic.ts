import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanEnv } from './env';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface FirestoreConfigPublic {
  projectId: string;
  databaseId: string;
}

let cachedConfig: FirestoreConfigPublic | null = null;

export function getPublicFirestoreConfig(): FirestoreConfigPublic {
  if (cachedConfig) return cachedConfig;
  const envProject = cleanEnv(process.env.FIREBASE_PROJECT_ID);
  const envDb = cleanEnv(process.env.FIRESTORE_DATABASE_ID);
  let projectId = envProject;
  let databaseId = envDb;

  try {
    const candidates = [
      path.resolve(__dirname, '..', 'firebase-applet-config.json'),
      path.resolve(__dirname, 'firebase-applet-config.json'),
    ];
    for (const cfgPath of candidates) {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
          projectId?: string;
          firestoreDatabaseId?: string;
        };
        if (!projectId) projectId = String(parsed.projectId ?? '').trim();
        if (!databaseId) databaseId = String(parsed.firestoreDatabaseId ?? '').trim();
        break;
      }
    }
  } catch {
    // ignore missing config
  }

  cachedConfig = {
    projectId,
    databaseId: databaseId || '(default)',
  };
  return cachedConfig;
}

type FirestoreRestValue = {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
};

export function decodeFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val || 'nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('arrayValue' in val) {
    return (val.arrayValue?.values ?? []).map((entry) => decodeFirestoreValue(entry));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue?.fields ?? {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

/**
 * Fetches a publicly readable Firestore document over standard HTTPS REST API.
 * Uses zero Admin SDK IAM credentials and strictly respects firestore.rules.
 * Returns null when missing (404), unauthorized (403), or unreachable.
 */
export async function fetchPublicFirestoreDoc(
  collectionPath: string,
  docId: string,
  options?: { bearerToken?: string; timeoutMs?: number }
): Promise<Record<string, unknown> | null> {
  const cfg = getPublicFirestoreConfig();
  if (!cfg.projectId || !docId) return null;

  const safePath = collectionPath
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const encodedId = encodeURIComponent(docId);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(cfg.databaseId)}/documents/${safePath}/${encodedId}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 5000);
  try {
    const headers: Record<string, string> = {};
    if (options?.bearerToken) {
      headers.Authorization = `Bearer ${options.bearerToken}`;
    }
    const resp = await fetch(url, { headers, signal: controller.signal });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
    if (!json.fields) return null;
    const decoded: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      decoded[k] = decodeFirestoreValue(v);
    }
    return decoded;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface AuthoritativeProduct {
  id: string;
  sku: string;
  name: string;
  priceInr: number;
  status: string;
  sizes: string[];
  colors: { id: string; name: string; hex?: string; filterClass?: string }[];
  collectionIds: string[];
  primaryImage: string;
  primaryObjectPosition?: string;
  variantStock?: Record<string, number>;
  source: 'firestore' | 'bundled';
}

export interface AuthoritativeSettings {
  freeShippingThresholdInr: number;
  standardShippingInr: number;
  expressShippingInr: number;
  taxRatePercent: number;
  taxInclusive: boolean;
  source: 'firestore' | 'default';
}

export interface AuthoritativePromotion {
  code: string;
  label: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr?: number;
  maxUses?: number;
  usedCount: number;
  startsAt?: string;
  expiresAt?: string;
  productIds?: string[];
  collectionIds?: string[];
  campaignStatus?: string;
  active: boolean;
}

export interface AuthoritativeGiftCard {
  code: string;
  currentBalanceInr: number;
  status: string;
  expiresAt?: string;
}

export interface AuthoritativeLoyaltyConfig {
  enabled: boolean;
  minRedeemPoints: number;
  pointValueInr: number;
  pointsPerHundredInr: number;
}

export async function fetchAuthoritativeProduct(
  productId: string,
  bundledFallback?: {
    id: string;
    sku: string;
    name: string;
    priceInr: number;
    status?: string;
    sizes: string[];
    colors: { id: string; name: string; hex?: string; filterClass?: string }[];
    collectionIds?: string[];
    primaryImage: string;
    primaryObjectPosition?: string;
    variantStock?: Record<string, number>;
  }
): Promise<AuthoritativeProduct | null> {
  const remote = await fetchPublicFirestoreDoc('products', productId);
  if (remote && typeof remote.priceInr === 'number') {
    const colorsRaw = Array.isArray(remote.colors) ? remote.colors : [];
    const colors = colorsRaw
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c) => ({
        id: String(c.id ?? ''),
        name: String(c.name ?? ''),
        hex: typeof c.hex === 'string' ? c.hex : undefined,
        filterClass: typeof c.filterClass === 'string' ? c.filterClass : undefined,
      }))
      .filter((c) => c.id && c.name);
    const variantStock: Record<string, number> | undefined =
      remote.variantStock && typeof remote.variantStock === 'object'
        ? Object.fromEntries(
            Object.entries(remote.variantStock as Record<string, unknown>).map(([k, v]) => [
              k,
              Math.max(0, Math.floor(Number(v ?? 0))),
            ])
          )
        : undefined;
    return {
      id: String(remote.id ?? productId),
      sku: String(remote.sku ?? ''),
      name: String(remote.name ?? ''),
      priceInr: Math.max(0, Math.round(Number(remote.priceInr))),
      status: String(remote.status ?? 'published'),
      sizes: Array.isArray(remote.sizes) ? remote.sizes.map(String) : [],
      colors,
      collectionIds: Array.isArray(remote.collectionIds) ? remote.collectionIds.map(String) : [],
      primaryImage: String(remote.primaryImage ?? bundledFallback?.primaryImage ?? ''),
      primaryObjectPosition:
        typeof remote.primaryObjectPosition === 'string'
          ? remote.primaryObjectPosition
          : bundledFallback?.primaryObjectPosition,
      variantStock,
      source: 'firestore',
    };
  }

  if (!bundledFallback) return null;
  return {
    id: bundledFallback.id,
    sku: bundledFallback.sku,
    name: bundledFallback.name,
    priceInr: Math.max(0, Math.round(bundledFallback.priceInr)),
    status: bundledFallback.status ?? 'published',
    sizes: bundledFallback.sizes,
    colors: bundledFallback.colors,
    collectionIds: bundledFallback.collectionIds ?? [],
    primaryImage: bundledFallback.primaryImage,
    primaryObjectPosition: bundledFallback.primaryObjectPosition,
    variantStock: bundledFallback.variantStock,
    source: 'bundled',
  };
}

export async function fetchAuthoritativeSettings(): Promise<AuthoritativeSettings> {
  const remote = await fetchPublicFirestoreDoc('store_settings', 'public');
  if (remote) {
    return {
      freeShippingThresholdInr: Math.max(0, Math.round(Number(remote.freeShippingThresholdInr ?? 10000))),
      standardShippingInr: Math.max(0, Math.round(Number(remote.standardShippingInr ?? 450))),
      expressShippingInr: Math.max(0, Math.round(Number(remote.expressShippingInr ?? 750))),
      taxRatePercent: Math.max(0, Math.min(40, Number(remote.taxRatePercent ?? 12))),
      taxInclusive: Boolean(remote.taxInclusive ?? true),
      source: 'firestore',
    };
  }
  return {
    freeShippingThresholdInr: 10000,
    standardShippingInr: 450,
    expressShippingInr: 750,
    taxRatePercent: 12,
    taxInclusive: true,
    source: 'default',
  };
}

export async function fetchAuthoritativePromotion(rawCode: string): Promise<AuthoritativePromotion | null> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) return null;
  const remote = await fetchPublicFirestoreDoc('promotions', code);
  if (!remote) return null;
  return {
    code: String(remote.code ?? code).toUpperCase(),
    label: String(remote.label ?? code),
    discountType: remote.discountType === 'fixed' ? 'fixed' : 'percent',
    discountValue: Math.max(0, Number(remote.discountValue ?? 0)),
    minOrderInr: Math.max(0, Math.round(Number(remote.minOrderInr ?? 0))),
    maxDiscountInr:
      typeof remote.maxDiscountInr === 'number' && remote.maxDiscountInr > 0
        ? Math.round(remote.maxDiscountInr)
        : undefined,
    maxUses:
      typeof remote.maxUses === 'number' && remote.maxUses > 0 ? Math.floor(remote.maxUses) : undefined,
    usedCount: Math.max(0, Math.floor(Number(remote.usedCount ?? 0))),
    startsAt: typeof remote.startsAt === 'string' ? remote.startsAt : undefined,
    expiresAt: typeof remote.expiresAt === 'string' ? remote.expiresAt : undefined,
    productIds: Array.isArray(remote.productIds) ? remote.productIds.map(String) : undefined,
    collectionIds: Array.isArray(remote.collectionIds) ? remote.collectionIds.map(String) : undefined,
    campaignStatus: typeof remote.campaignStatus === 'string' ? remote.campaignStatus : undefined,
    active: Boolean(remote.active),
  };
}

export async function fetchAuthoritativeGiftCard(rawCode: string): Promise<AuthoritativeGiftCard | null> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (code.length < 4 || code.length > 40) return null;
  const remote = await fetchPublicFirestoreDoc('gift_cards', code);
  if (!remote) return null;
  return {
    code: String(remote.code ?? code).toUpperCase(),
    currentBalanceInr: Math.max(0, Math.round(Number(remote.currentBalanceInr ?? 0))),
    status: String(remote.status ?? 'active'),
    expiresAt: typeof remote.expiresAt === 'string' ? remote.expiresAt : undefined,
  };
}

export async function fetchAuthoritativeLoyaltyRules(): Promise<AuthoritativeLoyaltyConfig> {
  const remote = await fetchPublicFirestoreDoc('loyalty_rules', 'default');
  if (remote) {
    return {
      enabled: Boolean(remote.enabled ?? true),
      minRedeemPoints: Math.max(1, Math.round(Number(remote.minRedeemPoints ?? 100))),
      pointValueInr: Math.max(0.1, Number(remote.pointValueInr ?? 1)),
      pointsPerHundredInr: Math.max(0, Number(remote.pointsPerHundredInr ?? 1)),
    };
  }
  return {
    enabled: true,
    minRedeemPoints: 100,
    pointValueInr: 1,
    pointsPerHundredInr: 1,
  };
}

/**
 * Fetches the authenticated user's own loyalty account using their verified Firebase ID token.
 * Zero Admin SDK IAM required — Firestore rules authorize `isOwner(uid)` directly.
 */
export async function fetchUserLoyaltyBalanceWithToken(
  uid: string,
  userBearerToken: string
): Promise<number> {
  if (!uid || !userBearerToken) return 0;
  const remote = await fetchPublicFirestoreDoc('loyalty_accounts', uid, {
    bearerToken: userBearerToken,
  });
  if (!remote) return 0;
  return Math.max(0, Math.floor(Number(remote.pointsBalance ?? 0)));
}

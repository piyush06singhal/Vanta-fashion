import { Product, ProductSizeMeasurement, StylePreferences } from '../types';
import { getProductStockSummary } from '../utils/recommendations';
import { auth } from './firebase';

export class AiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'AI_ERROR') {
    super(message);
    this.name = 'AiClientError';
    this.status = status;
    this.code = code;
  }
}

export interface AiStatusResponse {
  configured: boolean;
  provider: string;
  model: string;
}

export interface AiOutfitItem {
  productId: string;
  reason: string;
}

export interface AiOutfit {
  title: string;
  rationale: string;
  items: AiOutfitItem[];
}

export interface AiFallbackMeta {
  source?: 'gemini' | 'catalog-fallback';
  fallbackUsed?: boolean;
  fallbackReason?: string;
  notice?: string;
}

export interface AiStylistResponse extends AiFallbackMeta {
  headline: string;
  stylingNote: string;
  budgetNote: string;
  outfits: AiOutfit[];
  provider: string;
  model: string;
}

export interface AiSearchResponse extends AiFallbackMeta {
  interpretation: string;
  matchedIds: string[];
  refinements: string[];
  noMatchReason: string;
  provider: string;
  model: string;
}

export interface AiOutfitSuggestResponse extends AiFallbackMeta {
  summary: string;
  suggestions: { productId: string; role: string; reason: string }[];
  provider: string;
  model: string;
}

export interface AiProductAssistResponse extends AiFallbackMeta {
  answer: string;
  stylingTips: string[];
  fitGuidance: string;
  pairingIds: string[];
  limitationNote: string;
  provider: string;
  model: string;
}

interface CatalogSnapshot {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  category: string;
  segment: string[];
  collection: string;
  priceInr: number;
  gsm: string;
  fabric: string;
  fit: string;
  origin: string;
  description: string;
  details: string[];
  care: string[];
  sizes: string[];
  sizeChart?: ProductSizeMeasurement[];
  measurementNote?: string;
  colors: { id: string; name: string }[];
  inStock: boolean;
  lowStock: boolean;
  inStockSizes: string[];
}

const CACHE_TTL_MS = 5 * 60_000;
const responseCache = new Map<string, { expiresAt: number; data: unknown }>();

function getCached<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached(key: string, data: unknown): void {
  if (responseCache.size > 40) {
    const oldest = responseCache.keys().next().value;
    if (oldest) responseCache.delete(oldest);
  }
  responseCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
}

export function buildCatalogSnapshot(products: Product[], includeMeasurements = true): CatalogSnapshot[] {
  return products
    .filter((p) => (p.status ?? 'published') === 'published')
    .map((product) => {
      const summary = getProductStockSummary(product);
      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        subtitle: product.subtitle,
        category: product.category,
        segment: product.segment,
        collection: product.collection,
        priceInr: product.priceInr,
        gsm: product.gsm,
        fabric: product.fabric,
        fit: product.fit,
        origin: product.origin,
        description: includeMeasurements ? product.description : product.description.slice(0, 220),
        details: includeMeasurements ? product.details.slice(0, 8) : [],
        care: includeMeasurements ? product.care.slice(0, 6) : [],
        sizes: product.sizes,
        ...(includeMeasurements && product.sizeChart && product.sizeChart.length > 0
          ? { sizeChart: product.sizeChart.slice(0, 12) }
          : {}),
        ...(includeMeasurements && product.measurementNote ? { measurementNote: product.measurementNote } : {}),
        colors: product.colors.map((c) => ({ id: c.id, name: c.name })),
        inStock: summary.inStock,
        lowStock: summary.lowStock,
        inStockSizes: summary.inStockSizes,
      };
    });
}

function sanitizePrefsForRequest(prefs?: StylePreferences | null) {
  if (!prefs) return null;
  const hasValues =
    prefs.styles.length > 0 ||
    prefs.preferredColors.length > 0 ||
    prefs.preferredFits.length > 0 ||
    prefs.preferredCategories.length > 0 ||
    prefs.budgetMaxInr !== null;
  if (!hasValues) return null;
  return {
    styles: prefs.styles,
    preferredColors: prefs.preferredColors,
    preferredFits: prefs.preferredFits,
    preferredCategories: prefs.preferredCategories,
    budgetMaxInr: prefs.budgetMaxInr,
  };
}

async function postJson<T>(
  endpoint: string,
  payload: Record<string, unknown>,
  timeoutMs = 30000,
  useCache = true,
  callerSignal?: AbortSignal
): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new AiClientError(
      'Please sign in with a verified account to use Gemini AI features.',
      401,
      'AUTH_REQUIRED'
    );
  }
  const idToken = await user.getIdToken();
  const cacheKey = `${endpoint}:${JSON.stringify(payload)}`;
  const uidCacheKey = `${user.uid}:${cacheKey}`;
  if (useCache) {
    const hit = getCached<T>(uidCacheKey);
    if (hit) return hit;
  }

  if (callerSignal?.aborted) {
    throw new AiClientError('AI request cancelled.', 0, 'AI_ABORTED');
  }

  const controller = new AbortController();
  let timedOut = false;
  const onCallerAbort = () => controller.abort();
  callerSignal?.addEventListener('abort', onCallerAbort, { once: true });
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
    };

    if (!res.ok) {
      throw new AiClientError(
        body.error || 'AI service returned an error.',
        res.status,
        body.code || 'AI_ERROR'
      );
    }

    if (useCache) setCached(uidCacheKey, body);
    return body as T;
  } catch (err: unknown) {
    if (err instanceof AiClientError) throw err;
    if ((err as { name?: string })?.name === 'AbortError') {
      if (callerSignal?.aborted && !timedOut) {
        throw new AiClientError('AI request cancelled.', 0, 'AI_ABORTED');
      }
      throw new AiClientError('AI request timed out. Please try again.', 504, 'AI_TIMEOUT');
    }
    throw new AiClientError(
      'Unable to reach the AI styling service. Check your connection and retry.',
      503,
      'AI_NETWORK_ERROR'
    );
  } finally {
    window.clearTimeout(timer);
    callerSignal?.removeEventListener('abort', onCallerAbort);
  }
}

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return { configured: false, provider: 'gemini', model: 'gemini-3.5-flash-lite' };
    return (await res.json()) as AiStatusResponse;
  } catch {
    return { configured: false, provider: 'gemini', model: 'gemini-3.5-flash-lite' };
  }
}

export async function requestAiStylist({
  prompt,
  products,
  preferences,
  contextProductIds = [],
}: {
  prompt: string;
  products: Product[];
  preferences?: StylePreferences | null;
  contextProductIds?: string[];
}): Promise<AiStylistResponse> {
  const validIds = new Set(products.map((p) => p.id));
  const data = await postJson<AiStylistResponse>('/api/ai/stylist', {
    prompt: prompt.trim(),
    catalog: buildCatalogSnapshot(products),
    preferences: sanitizePrefsForRequest(preferences),
    contextProductIds: contextProductIds.filter((id) => validIds.has(id)).slice(0, 16),
  });

  // Client-side integrity filter: never surface products absent from live catalog
  return {
    ...data,
    outfits: (data.outfits ?? [])
      .map((outfit) => ({
        ...outfit,
        items: (outfit.items ?? []).filter((item) => validIds.has(item.productId)),
      }))
      .filter((outfit) => outfit.items.length > 0),
  };
}

export async function requestAiSearch({
  query,
  products,
  preferences,
  signal,
}: {
  query: string;
  products: Product[];
  preferences?: StylePreferences | null;
  signal?: AbortSignal;
}): Promise<AiSearchResponse> {
  const validIds = new Set(products.map((p) => p.id));
  const data = await postJson<AiSearchResponse>(
    '/api/ai/search',
    {
      query: query.trim(),
      catalog: buildCatalogSnapshot(products, false),
      preferences: sanitizePrefsForRequest(preferences),
    },
    30000,
    true,
    signal
  );

  return {
    ...data,
    matchedIds: (data.matchedIds ?? []).filter((id) => validIds.has(id)),
  };
}

export async function requestAiOutfitSuggestions({
  selectedProductIds,
  products,
  preferences,
}: {
  selectedProductIds: string[];
  products: Product[];
  preferences?: StylePreferences | null;
}): Promise<AiOutfitSuggestResponse> {
  const validIds = new Set(products.map((p) => p.id));
  const selectedSet = new Set(selectedProductIds);
  const data = await postJson<AiOutfitSuggestResponse>('/api/ai/outfit-suggest', {
    selectedProductIds: selectedProductIds.filter((id) => validIds.has(id)),
    catalog: buildCatalogSnapshot(products, false),
    preferences: sanitizePrefsForRequest(preferences),
  });

  return {
    ...data,
    suggestions: (data.suggestions ?? []).filter(
      (s) => validIds.has(s.productId) && !selectedSet.has(s.productId)
    ),
  };
}

export async function requestAiProductAssist({
  productId,
  question,
  products,
  preferences,
}: {
  productId: string;
  question?: string;
  products: Product[];
  preferences?: StylePreferences | null;
}): Promise<AiProductAssistResponse> {
  const validIds = new Set(products.map((p) => p.id));
  const data = await postJson<AiProductAssistResponse>('/api/ai/product-assist', {
    productId,
    question: (question ?? '').trim(),
    catalog: buildCatalogSnapshot(products),
    preferences: sanitizePrefsForRequest(preferences),
  });

  return {
    ...data,
    pairingIds: (data.pairingIds ?? []).filter((id) => validIds.has(id) && id !== productId),
  };
}

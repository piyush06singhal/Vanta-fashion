import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';
const REQUEST_TIMEOUT_MS = 25000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 25;

// === Types for sanitized catalog & request payloads ===
interface CatalogSnapshotItem {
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
  colors: { id: string; name: string }[];
  inStock: boolean;
  lowStock: boolean;
  inStockSizes: string[];
}

interface SanitizedStylePreferences {
  styles?: string[];
  preferredColors?: string[];
  preferredFits?: string[];
  preferredCategories?: string[];
  budgetMaxInr?: number | null;
}

// === Lightweight per-IP rate limiter ===
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function aiRateLimit(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    next();
    return;
  }
  if (bucket.count >= RATE_LIMIT_MAX) {
    const retryAfterSec = Math.ceil((bucket.resetAt - now) / 1000);
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: 'Too many AI requests. Please pause briefly and try again.',
      code: 'RATE_LIMITED',
      retryAfterSec,
    });
    return;
  }
  bucket.count += 1;
  next();
}

// Periodic cleanup to avoid unbounded memory growth
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets.entries()) {
    if (now >= v.resetAt) rateBuckets.delete(k);
  }
}, 120_000).unref();

// === Gemini API Helpers ===
function isGeminiConfigured(): boolean {
  const key = (process.env.GEMINI_API_KEY ?? '').trim();
  return key.length > 10 && key !== 'MY_GEMINI_API_KEY';
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI {
  const key = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!isGeminiConfigured()) {
    const err = new Error(
      'AI styling is not configured on this server (missing GEMINI_API_KEY).'
    ) as Error & { status?: number; code?: string };
    err.status = 503;
    err.code = 'AI_UNCONFIGURED';
    throw err;
  }
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
    cachedKey = key;
  }
  return cachedClient;
}

async function callGeminiJson<T>({
  systemInstruction,
  prompt,
  schema,
}: {
  systemInstruction: string;
  prompt: string;
  schema: Record<string, unknown>;
}): Promise<T> {
  const ai = getGeminiClient();

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      const err = new Error('AI request timed out. Please try again.') as Error & {
        status?: number;
        code?: string;
      };
      err.status = 504;
      err.code = 'AI_TIMEOUT';
      reject(err);
    }, REQUEST_TIMEOUT_MS);
  });

  try {
    const interaction = await Promise.race([
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      }),
      timeoutPromise,
    ]);

    const rawText = (interaction.output_text ?? '').trim();
    if (!rawText) {
      const err = new Error('AI returned an empty response.') as Error & {
        status?: number;
        code?: string;
      };
      err.status = 502;
      err.code = 'AI_EMPTY_RESPONSE';
      throw err;
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    return JSON.parse(cleaned) as T;
  } catch (err: unknown) {
    const anyErr = err as { status?: number; code?: string; message?: string };
    if (anyErr?.code === 'AI_UNCONFIGURED' || anyErr?.code === 'AI_TIMEOUT' || anyErr?.code === 'AI_EMPTY_RESPONSE') {
      throw err;
    }
    const status = typeof anyErr?.status === 'number' ? anyErr.status : 0;
    const msg = String(anyErr?.message ?? '');
    if (status === 429 || /quota|rate/i.test(msg)) {
      const wrapped = new Error('AI capacity limit reached. Please retry in a moment.') as Error & {
        status?: number;
        code?: string;
      };
      wrapped.status = 429;
      wrapped.code = 'AI_QUOTA_EXCEEDED';
      throw wrapped;
    }
    if (status === 401 || status === 403 || /api key/i.test(msg)) {
      const wrapped = new Error('AI provider credentials were rejected by the server.') as Error & {
        status?: number;
        code?: string;
      };
      wrapped.status = 503;
      wrapped.code = 'AI_AUTH_ERROR';
      throw wrapped;
    }
    console.error('[VANTA AI] Upstream error:', msg);
    const wrapped = new Error('Unable to reach the AI styling service right now.') as Error & {
      status?: number;
      code?: string;
    };
    wrapped.status = 502;
    wrapped.code = 'AI_UPSTREAM_ERROR';
    throw wrapped;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function sendAiError(res: Response, err: unknown): void {
  const anyErr = err as { status?: number; code?: string; message?: string };
  const status = typeof anyErr?.status === 'number' ? anyErr.status : 500;
  res.status(status).json({
    error: anyErr?.message || 'AI request failed.',
    code: anyErr?.code || 'AI_ERROR',
  });
}

// === Input sanitizers (no PII accepted or forwarded) ===
function clipStr(val: unknown, max: number): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : '';
}

function sanitizeStringArray(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((v) => clipStr(v, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function sanitizeCatalog(raw: unknown): CatalogSnapshotItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 60)
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Record<string, unknown>;
      const id = clipStr(item.id, 100);
      const name = clipStr(item.name, 120);
      if (!id || !name) return null;
      const colorsRaw = Array.isArray(item.colors) ? item.colors : [];
      const colors = colorsRaw
        .slice(0, 10)
        .map((c) => {
          if (!c || typeof c !== 'object') return null;
          const obj = c as Record<string, unknown>;
          const cid = clipStr(obj.id, 64);
          const cname = clipStr(obj.name, 64);
          return cid && cname ? { id: cid, name: cname } : null;
        })
        .filter((c): c is { id: string; name: string } => c !== null);
      return {
        id,
        sku: clipStr(item.sku, 64),
        name,
        subtitle: clipStr(item.subtitle, 160),
        category: clipStr(item.category, 40),
        segment: sanitizeStringArray(item.segment, 4, 24),
        collection: clipStr(item.collection, 80),
        priceInr: Number.isFinite(Number(item.priceInr)) ? Math.max(0, Number(item.priceInr)) : 0,
        gsm: clipStr(item.gsm, 32),
        fabric: clipStr(item.fabric, 120),
        fit: clipStr(item.fit, 120),
        origin: clipStr(item.origin, 80),
        description: clipStr(item.description, 600),
        details: sanitizeStringArray(item.details, 10, 140),
        care: sanitizeStringArray(item.care, 8, 100),
        sizes: sanitizeStringArray(item.sizes, 10, 12),
        colors,
        inStock: Boolean(item.inStock ?? true),
        lowStock: Boolean(item.lowStock ?? false),
        inStockSizes: sanitizeStringArray(item.inStockSizes, 10, 12),
      };
    })
    .filter((i): i is CatalogSnapshotItem => i !== null);
}

function sanitizePreferences(raw: unknown): SanitizedStylePreferences | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const budgetRaw = Number(p.budgetMaxInr);
  return {
    styles: sanitizeStringArray(p.styles, 8, 40),
    preferredColors: sanitizeStringArray(p.preferredColors, 8, 40),
    preferredFits: sanitizeStringArray(p.preferredFits, 6, 40),
    preferredCategories: sanitizeStringArray(p.preferredCategories, 6, 40),
    budgetMaxInr: Number.isFinite(budgetRaw) && budgetRaw > 0 ? Math.min(budgetRaw, 500000) : null,
  };
}

function formatCatalogForPrompt(catalog: CatalogSnapshotItem[]): string {
  return JSON.stringify(
    catalog.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      segment: p.segment,
      priceInr: p.priceInr,
      gsm: p.gsm,
      fabric: p.fabric,
      fit: p.fit,
      colors: p.colors.map((c) => c.name),
      sizes: p.sizes,
      inStock: p.inStock,
      inStockSizes: p.inStockSizes,
      lowStock: p.lowStock,
      subtitle: p.subtitle,
      description: p.description,
      details: p.details.slice(0, 5),
    }))
  );
}

const BASE_SYSTEM_INSTRUCTION = `You are VANTA's editorial fashion stylist for a contemporary minimalist streetwear house (India, prices in INR ₹).
STRICT GROUNDING RULES:
1. Only reference products present in the supplied CATALOG JSON, using their exact "id" string.
2. NEVER invent product names, prices, links, colors, sizes, fabrics, GSM weights, discounts, or footwear/accessories that are not in CATALOG.
3. Note honestly that VANTA's current catalog consists only of apparel in the provided categories (no footwear or accessories exist unless explicitly listed in CATALOG).
4. Respect stock status: flag or avoid out-of-stock products when suggesting wearable outfits.
5. Tone: composed, architectural, restrained, editorial. No emojis, no hype words, no exclamation marks.
6. Return strictly valid JSON matching the requested schema.`;

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // === Health & AI capability status (never exposes key) ===
  app.get('/api/ai/status', (_req, res) => {
    res.json({
      configured: isGeminiConfigured(),
      provider: 'gemini',
      model: MODEL_NAME,
    });
  });

  // === 1. AI Personal Stylist ===
  app.post('/api/ai/stylist', aiRateLimit, async (req, res) => {
    try {
      const prompt = clipStr(req.body?.prompt, 600);
      const catalog = sanitizeCatalog(req.body?.catalog);
      const preferences = sanitizePreferences(req.body?.preferences);
      const contextProductIds = sanitizeStringArray(req.body?.contextProductIds, 20, 100);

      if (!prompt || prompt.length < 3) {
        res.status(400).json({ error: 'Please describe the look or occasion you have in mind.' });
        return;
      }
      if (catalog.length === 0) {
        res.status(400).json({ error: 'Product catalog snapshot is required.' });
        return;
      }

      const validIds = new Set(catalog.map((p) => p.id));
      const schema = {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          stylingNote: { type: 'string' },
          budgetNote: { type: 'string' },
          outfits: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                rationale: { type: 'string' },
                items: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      productId: { type: 'string' },
                      reason: { type: 'string' },
                    },
                    required: ['productId', 'reason'],
                  },
                },
              },
              required: ['title', 'rationale', 'items'],
            },
          },
        },
        required: ['headline', 'stylingNote', 'budgetNote', 'outfits'],
      };

      const userPrompt = [
        `CLIENT REQUEST: "${prompt}"`,
        preferences ? `OPTIONAL STYLE PREFERENCES: ${JSON.stringify(preferences)}` : 'OPTIONAL STYLE PREFERENCES: none',
        contextProductIds.length > 0
          ? `WISHLIST/PURCHASED CONTEXT PRODUCT IDS: ${JSON.stringify(contextProductIds.filter((id) => validIds.has(id)))}`
          : '',
        `CATALOG (${catalog.length} garments): ${formatCatalogForPrompt(catalog)}`,
        'Propose 1 to 2 distinct, cohesive complete outfits (each 2 to 3 garments from different categories when possible) grounded ONLY in CATALOG. If the user specifies a budget, keep total INR within it when feasible and explain honestly in budgetNote if no combination fits under that limit.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const result = await callGeminiJson<{
        headline?: string;
        stylingNote?: string;
        budgetNote?: string;
        outfits?: { title?: string; rationale?: string; items?: { productId?: string; reason?: string }[] }[];
      }>({
        systemInstruction: BASE_SYSTEM_INSTRUCTION,
        prompt: userPrompt,
        schema,
      });

      const outfits = (Array.isArray(result.outfits) ? result.outfits : [])
        .slice(0, 3)
        .map((o) => {
          const seen = new Set<string>();
          const items = (Array.isArray(o.items) ? o.items : [])
            .map((it) => ({
              productId: clipStr(it?.productId, 100),
              reason: clipStr(it?.reason, 220),
            }))
            .filter((it) => {
              if (!validIds.has(it.productId) || seen.has(it.productId)) return false;
              seen.add(it.productId);
              return true;
            })
            .slice(0, 4);
          return {
            title: clipStr(o.title, 80) || 'Curated Look',
            rationale: clipStr(o.rationale, 320),
            items,
          };
        })
        .filter((o) => o.items.length > 0);

      res.json({
        headline: clipStr(result.headline, 100) || 'Stylist Selection',
        stylingNote: clipStr(result.stylingNote, 360),
        budgetNote: clipStr(result.budgetNote, 240),
        outfits,
        provider: 'gemini',
        model: MODEL_NAME,
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // === 2. AI Natural-Language Product Search ===
  app.post('/api/ai/search', aiRateLimit, async (req, res) => {
    try {
      const queryText = clipStr(req.body?.query, 300);
      const catalog = sanitizeCatalog(req.body?.catalog);
      const preferences = sanitizePreferences(req.body?.preferences);

      if (!queryText || queryText.length < 2) {
        res.status(400).json({ error: 'Search query must be at least 2 characters.' });
        return;
      }
      if (catalog.length === 0) {
        res.status(400).json({ error: 'Product catalog snapshot is required.' });
        return;
      }

      const validIds = new Set(catalog.map((p) => p.id));
      const schema = {
        type: 'object',
        properties: {
          interpretation: { type: 'string' },
          matchedIds: { type: 'array', items: { type: 'string' } },
          refinements: { type: 'array', items: { type: 'string' } },
          noMatchReason: { type: 'string' },
        },
        required: ['interpretation', 'matchedIds', 'refinements', 'noMatchReason'],
      };

      const userPrompt = [
        `NATURAL-LANGUAGE SEARCH: "${queryText}"`,
        preferences ? `OPTIONAL STYLE PREFERENCES: ${JSON.stringify(preferences)}` : '',
        `CATALOG (${catalog.length} garments): ${formatCatalogForPrompt(catalog)}`,
        'Return matchedIds ordered from best match to lowest match using exact CATALOG ids only. Match against category, fit, GSM weight, fabric, colorways, segment, priceInr, description, and stock status. Provide up to 3 concise follow-up refinement phrases (e.g., "Under ₹6,000", "Heavyweight fleece"). If nothing truly fits, return an empty matchedIds array and explain why honestly in noMatchReason.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const result = await callGeminiJson<{
        interpretation?: string;
        matchedIds?: string[];
        refinements?: string[];
        noMatchReason?: string;
      }>({
        systemInstruction: BASE_SYSTEM_INSTRUCTION,
        prompt: userPrompt,
        schema,
      });

      const seen = new Set<string>();
      const matchedIds = (Array.isArray(result.matchedIds) ? result.matchedIds : [])
        .map((id) => clipStr(id, 100))
        .filter((id) => {
          if (!validIds.has(id) || seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .slice(0, 12);

      res.json({
        interpretation: clipStr(result.interpretation, 240),
        matchedIds,
        refinements: sanitizeStringArray(result.refinements, 4, 48),
        noMatchReason: clipStr(result.noMatchReason, 240),
        provider: 'gemini',
        model: MODEL_NAME,
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // === 3. AI Complementary Outfit Suggestions ===
  app.post('/api/ai/outfit-suggest', aiRateLimit, async (req, res) => {
    try {
      const selectedProductIds = sanitizeStringArray(req.body?.selectedProductIds, 6, 100);
      const catalog = sanitizeCatalog(req.body?.catalog);
      const preferences = sanitizePreferences(req.body?.preferences);

      if (catalog.length === 0) {
        res.status(400).json({ error: 'Product catalog snapshot is required.' });
        return;
      }

      const validIds = new Set(catalog.map((p) => p.id));
      const selectedValid = selectedProductIds.filter((id) => validIds.has(id));
      const selectedSet = new Set(selectedValid);

      const schema = {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          suggestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                productId: { type: 'string' },
                role: { type: 'string' },
                reason: { type: 'string' },
              },
              required: ['productId', 'role', 'reason'],
            },
          },
        },
        required: ['summary', 'suggestions'],
      };

      const userPrompt = [
        `CURRENTLY SELECTED PRODUCT IDS: ${JSON.stringify(selectedValid)}`,
        preferences ? `OPTIONAL STYLE PREFERENCES: ${JSON.stringify(preferences)}` : '',
        `CATALOG: ${formatCatalogForPrompt(catalog)}`,
        'Suggest 1 to 3 complementary garments from CATALOG that are NOT already selected, balancing silhouette, fabric weight (GSM), color palette, and missing garment categories (outerwear, hoodies/tees, trousers). Never invent items outside CATALOG.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const result = await callGeminiJson<{
        summary?: string;
        suggestions?: { productId?: string; role?: string; reason?: string }[];
      }>({
        systemInstruction: BASE_SYSTEM_INSTRUCTION,
        prompt: userPrompt,
        schema,
      });

      const seen = new Set<string>();
      const suggestions = (Array.isArray(result.suggestions) ? result.suggestions : [])
        .map((s) => ({
          productId: clipStr(s?.productId, 100),
          role: clipStr(s?.role, 40),
          reason: clipStr(s?.reason, 220),
        }))
        .filter((s) => {
          if (!validIds.has(s.productId) || selectedSet.has(s.productId) || seen.has(s.productId)) {
            return false;
          }
          seen.add(s.productId);
          return true;
        })
        .slice(0, 4);

      res.json({
        summary: clipStr(result.summary, 260),
        suggestions,
        provider: 'gemini',
        model: MODEL_NAME,
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // === 4. Product-Level AI Styling & Fit Assistant ===
  app.post('/api/ai/product-assist', aiRateLimit, async (req, res) => {
    try {
      const productId = clipStr(req.body?.productId, 100);
      const question = clipStr(req.body?.question, 300);
      const catalog = sanitizeCatalog(req.body?.catalog);
      const preferences = sanitizePreferences(req.body?.preferences);

      const target = catalog.find((p) => p.id === productId);
      if (!target) {
        res.status(400).json({ error: 'Selected product was not found in the catalog.' });
        return;
      }

      const validIds = new Set(catalog.map((p) => p.id));
      const schema = {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          stylingTips: { type: 'array', items: { type: 'string' } },
          fitGuidance: { type: 'string' },
          pairingIds: { type: 'array', items: { type: 'string' } },
          limitationNote: { type: 'string' },
        },
        required: ['answer', 'stylingTips', 'fitGuidance', 'pairingIds', 'limitationNote'],
      };

      const userPrompt = [
        `FOCUS PRODUCT: ${JSON.stringify(target)}`,
        question
          ? `CLIENT QUESTION: "${question}"`
          : 'CLIENT QUESTION: Provide concise styling direction, pairing recommendations, and verified fit/sizing guidance for this garment.',
        preferences ? `OPTIONAL STYLE PREFERENCES: ${JSON.stringify(preferences)}` : '',
        `FULL CATALOG: ${formatCatalogForPrompt(catalog)}`,
        'Ground fitGuidance strictly in the product fit, GSM, fabric, and available sizes fields. If exact body measurements (chest/length cm) are not present in the product data, state that honestly in limitationNote rather than inventing numbers. Choose up to 3 complementary pairingIds excluding the focus product id.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const result = await callGeminiJson<{
        answer?: string;
        stylingTips?: string[];
        fitGuidance?: string;
        pairingIds?: string[];
        limitationNote?: string;
      }>({
        systemInstruction: BASE_SYSTEM_INSTRUCTION,
        prompt: userPrompt,
        schema,
      });

      const seen = new Set<string>();
      const pairingIds = (Array.isArray(result.pairingIds) ? result.pairingIds : [])
        .map((id) => clipStr(id, 100))
        .filter((id) => {
          if (!validIds.has(id) || id === productId || seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .slice(0, 3);

      res.json({
        answer: clipStr(result.answer, 420),
        stylingTips: sanitizeStringArray(result.stylingTips, 4, 200),
        fitGuidance: clipStr(result.fitGuidance, 320),
        pairingIds,
        limitationNote: clipStr(result.limitationNote, 240),
        provider: 'gemini',
        model: MODEL_NAME,
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // === Frontend serving ===
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[VANTA] Server listening on http://0.0.0.0:${PORT} (mode: ${isProd ? 'production' : 'development'}, AI configured: ${isGeminiConfigured()})`
    );
  });
}

startServer().catch((err) => {
  console.error('[VANTA] Failed to start server:', err);
  process.exit(1);
});

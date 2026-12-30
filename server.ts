import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  TryOnServiceError,
  generateVirtualTryOn,
  getTryOnStatus,
  isTryOnConfigured,
  isTryOnFallbackConfigured,
} from './server/tryOnService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 25000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 25;

// Load public Firebase project ID for cryptographic ID-token verification (zero IAM required)
function readFirebaseProjectId(): string {
  const fromEnv = (process.env.FIREBASE_PROJECT_ID ?? '').trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      return String(parsed.projectId ?? '').trim();
    }
  } catch {
    // ignore missing/malformed config
  }
  return '';
}

const FIREBASE_PROJECT_ID = readFirebaseProjectId();
const DEFAULT_BOOTSTRAP_ADMIN = 'piyush.singhal.2004@gmail.com';
function getAllowedAdminEmails(): Set<string> {
  const raw = (process.env.ADMIN_EMAILS ?? '').trim();
  const list = raw
    ? raw.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
    : [DEFAULT_BOOTSTRAP_ADMIN];
  return new Set(list);
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
async function getGoogleSecureTokenCerts(forceRefresh = false): Promise<Record<string, string>> {
  if (!forceRefresh && cachedGoogleCerts && Date.now() < cachedGoogleCerts.expiresAt) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase public signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheHeader = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheHeader);
  const ttlMs = maxAgeMatch ? Math.max(60_000, Number(maxAgeMatch[1]) * 1000) : 3_600_000;
  cachedGoogleCerts = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

interface VerifiedFirebaseClaims {
  sub: string;
  email: string;
  email_verified: boolean;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseClaims> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('FIREBASE_PROJECT_ID is not configured on the server.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm.');
  }
  let certs = await getGoogleSecureTokenCerts();
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getGoogleSecureTokenCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Unknown token signing key.');
  }
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const validSig = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!validSig) {
    throw new Error('Invalid token signature.');
  }
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Partial<VerifiedFirebaseClaims>;
  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== expectedIss ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    throw new Error('Token claims verification failed.');
  }
  return {
    sub: payload.sub,
    email: String(payload.email ?? '').toLowerCase(),
    email_verified: Boolean(payload.email_verified),
    aud: payload.aud,
    iss: payload.iss,
    exp: payload.exp,
    iat: payload.iat,
  };
}

async function requireVerifiedAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) {
    res.status(401).json({
      error: 'Administrator sign-in is required for this endpoint.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  try {
    const claims = await verifyFirebaseIdToken(match[1]);
    const allowedAdmins = getAllowedAdminEmails();
    if (!claims.email_verified || !allowedAdmins.has(claims.email)) {
      res.status(403).json({
        error: 'This account is not authorized for server-side admin actions.',
        code: 'FORBIDDEN_ADMIN',
      });
      return;
    }
    (req as Request & { adminClaims?: VerifiedFirebaseClaims }).adminClaims = claims;
    next();
  } catch {
    res.status(401).json({
      error: 'Invalid or expired authentication token.',
      code: 'INVALID_TOKEN',
    });
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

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
  sizeChart?: Record<string, string | number>[];
  measurementNote?: string;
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

// === Lightweight per-IP rate limiters (bounded cleanup) ===
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number, message: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      const retryAfterSec = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: message,
        code: 'RATE_LIMITED',
        retryAfterSec,
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}

const aiRateLimit = createRateLimiter(
  'ai',
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
  'Too many AI requests. Please pause briefly and try again.'
);
const recoveryRateLimit = createRateLimiter(
  'recovery',
  20,
  RATE_LIMIT_WINDOW_MS,
  'Too many recovery link requests. Please try again shortly.'
);
const emailRateLimit = createRateLimiter(
  'email',
  10,
  RATE_LIMIT_WINDOW_MS,
  'Too many email dispatch attempts. Please wait a minute and retry.'
);
const errorLogRateLimit = createRateLimiter(
  'errlog',
  20,
  RATE_LIMIT_WINDOW_MS,
  'Too many error reports.'
);
const tryOnRateLimit = createRateLimiter(
  'tryon',
  6,
  RATE_LIMIT_WINDOW_MS,
  'Too many virtual try-on requests. Please wait a minute and retry.'
);

// Periodic cleanup to avoid unbounded memory growth
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets.entries()) {
    if (now >= v.resetAt) rateBuckets.delete(k);
  }
}, 120_000).unref();

const SERVER_STARTED_AT = Date.now();

function getAllowedHosts(req: Request): Set<string> {
  const hosts = new Set<string>();
  const addHost = (raw?: string) => {
    if (!raw) return;
    for (const part of raw.split(',')) {
      const trimmed = part.trim().toLowerCase().replace(/:\d+$/, '');
      if (trimmed) hosts.add(trimmed);
    }
  };
  addHost(req.get('x-forwarded-host'));
  addHost(req.get('host'));
  if (process.env.APP_URL) {
    try {
      hosts.add(new URL(process.env.APP_URL).hostname.toLowerCase());
    } catch {
      // ignore invalid APP_URL
    }
  }
  return hosts;
}

function enforceSameOriginOnMutations(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }
  const origin = req.get('origin');
  if (!origin) {
    next();
    return;
  }
  try {
    const originHost = new URL(origin).hostname.toLowerCase();
    const allowed = getAllowedHosts(req);
    const isLocalDev =
      process.env.NODE_ENV !== 'production' &&
      (originHost === 'localhost' || originHost === '127.0.0.1');
    if (allowed.has(originHost) || isLocalDev) {
      next();
      return;
    }
    res.status(403).json({
      error: 'Cross-origin request denied.',
      code: 'FORBIDDEN_ORIGIN',
    });
  } catch {
    res.status(403).json({
      error: 'Invalid Origin header.',
      code: 'FORBIDDEN_ORIGIN',
    });
  }
}

function resolveBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  const proto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  const host = (req.get('x-forwarded-host') || req.get('host') || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function logEvent(level: 'info' | 'warn' | 'error', event: string, meta?: Record<string, string | number | boolean>): void {
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ?? {}),
  });
  if (level === 'error') {
    console.error(entry);
  } else if (level === 'warn') {
    console.warn(entry);
  } else {
    console.log(entry);
  }
}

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

type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

async function callGeminiJsonOnce<T>({
  systemInstruction,
  prompt,
  schema,
  thinkingLevel = 'low',
  timeoutMs = REQUEST_TIMEOUT_MS,
}: {
  systemInstruction: string;
  prompt: string;
  schema: Record<string, unknown>;
  thinkingLevel?: ThinkingLevel;
  timeoutMs?: number;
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
    }, timeoutMs);
  });

  try {
    const interaction = await Promise.race([
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: thinkingLevel,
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
    logEvent('error', 'ai_upstream_error', { status: status || 502 });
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

async function callGeminiJson<T>(args: {
  systemInstruction: string;
  prompt: string;
  schema: Record<string, unknown>;
  thinkingLevel?: ThinkingLevel;
  timeoutMs?: number;
}): Promise<T> {
  try {
    return await callGeminiJsonOnce<T>(args);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    // Controlled single retry only on transient upstream/empty response errors
    if (code === 'AI_UPSTREAM_ERROR' || code === 'AI_EMPTY_RESPONSE') {
      await new Promise((r) => setTimeout(r, 400));
      return callGeminiJsonOnce<T>(args);
    }
    throw err;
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

const ALLOWED_MEASUREMENT_KEYS = [
  'chestCm',
  'shoulderCm',
  'lengthCm',
  'sleeveCm',
  'waistCm',
  'inseamCm',
  'thighCm',
  'hemOpeningCm',
  'footLengthCm',
  'soleHeightCm',
  'widthCm',
  'heightCm',
  'depthCm',
  'strapDropCm',
  'circumferenceCm',
] as const;

function sanitizeSizeChart(raw: unknown): Record<string, string | number>[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const rows = raw
    .slice(0, 12)
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const size = clipStr(obj.size, 12);
      if (!size) return null;
      const clean: Record<string, string | number> = { size };
      let hasNumeric = false;
      for (const key of ALLOWED_MEASUREMENT_KEYS) {
        const val = Number(obj[key]);
        if (Number.isFinite(val) && val > 0 && val < 300) {
          clean[key] = Math.round(val * 10) / 10;
          hasNumeric = true;
        }
      }
      return hasNumeric ? clean : null;
    })
    .filter((r): r is Record<string, string | number> => r !== null);
  return rows.length > 0 ? rows : undefined;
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
      const sizeChart = sanitizeSizeChart(item.sizeChart);
      const measurementNote = clipStr(item.measurementNote, 300);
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
        ...(sizeChart ? { sizeChart } : {}),
        ...(measurementNote ? { measurementNote } : {}),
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
      ...(p.sizeChart ? { sizeChart: p.sizeChart } : {}),
      ...(p.measurementNote ? { measurementNote: p.measurementNote } : {}),
      inStock: p.inStock,
      inStockSizes: p.inStockSizes,
      lowStock: p.lowStock,
      subtitle: p.subtitle,
      description: p.description,
      details: p.details.slice(0, 5),
    }))
  );
}

function formatCatalogForCompactPrompt(catalog: CatalogSnapshotItem[]): string {
  return JSON.stringify(
    catalog.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      subtitle: p.subtitle,
      category: p.category,
      segment: p.segment,
      collection: p.collection,
      priceInr: p.priceInr,
      gsm: p.gsm,
      fabric: p.fabric,
      fit: p.fit,
      colors: p.colors.map((c) => c.name),
      sizes: p.sizes,
      inStock: p.inStock,
      inStockSizes: p.inStockSizes,
      lowStock: p.lowStock,
      description: p.description.slice(0, 180),
    }))
  );
}

// === Resilient Deterministic AI Fallback Generators ===
function executeFallbackSearch(
  query: string,
  catalog: CatalogSnapshotItem[],
  preferences?: SanitizedStylePreferences | null
): {
  interpretation: string;
  matchedIds: string[];
  refinements: string[];
  noMatchReason: string;
} {
  const q = query.toLowerCase().trim();
  const tokens = q.split(/[\s,–—\-_]+/).filter((t) => t.length > 1);

  // Parse price constraints (e.g. "under 6000", "under ₹6,000", "< 8000")
  const underMatch = /(?:under|below|less than|<)\s*₹?\s*(\d+[\d,]*)/i.exec(q);
  const maxPrice = underMatch ? Number(underMatch[1].replace(/,/g, '')) : preferences?.budgetMaxInr ?? null;

  // Category synonyms mapping
  const categorySynonyms: Record<string, string[]> = {
    hoodies: ['hoodie', 'hoodies', 'knitwear', 'pullover', 'cardigan', 'sweater'],
    outerwear: ['outerwear', 'jacket', 'coat', 'parka', 'trench', 'vest', 'gilet', 'blazer', 'overshirt', 'windbreaker'],
    tees: ['tee', 'tees', 't-shirt', 'shirt', 'crewneck'],
    trousers: ['trouser', 'trousers', 'cargo', 'pant', 'pants', 'denim', 'jeans', 'selvedge'],
    footwear: ['footwear', 'shoe', 'shoes', 'boot', 'boots', 'runner', 'derby', 'sneaker'],
    accessories: ['accessory', 'accessories', 'bag', 'crossbody', 'beanie', 'tote', 'cap', 'hat'],
  };

  const detectedCategories = new Set<string>();
  for (const [cat, syns] of Object.entries(categorySynonyms)) {
    if (syns.some((syn) => q.includes(syn))) {
      detectedCategories.add(cat);
    }
  }

  const scored = catalog.map((p) => {
    let score = 0;
    const nameLow = p.name.toLowerCase();
    const catLow = p.category.toLowerCase();
    const descLow = (p.description || '').toLowerCase();
    const fabricLow = (p.fabric || '').toLowerCase();
    const fitLow = (p.fit || '').toLowerCase();
    const gsmLow = (p.gsm || '').toLowerCase();
    const subLow = (p.subtitle || '').toLowerCase();
    const skuLow = (p.sku || '').toLowerCase();
    const colorsLow = p.colors.map((c) => c.name.toLowerCase()).join(' ');

    if (nameLow === q) score += 100;
    else if (nameLow.includes(q)) score += 60;
    if (skuLow.includes(q)) score += 80;

    if (detectedCategories.has(catLow)) score += 40;

    for (const t of tokens) {
      if (nameLow.includes(t)) score += 25;
      if (catLow.includes(t)) score += 20;
      if (fitLow.includes(t)) score += 18;
      if (gsmLow.includes(t)) score += 18;
      if (colorsLow.includes(t)) score += 15;
      if (fabricLow.includes(t)) score += 12;
      if (subLow.includes(t)) score += 10;
      if (descLow.includes(t)) score += 6;
    }

    if (preferences?.preferredCategories?.includes(p.category)) score += 15;
    if (preferences?.preferredFits?.some((f) => fitLow.includes(f.toLowerCase()))) score += 12;

    if (maxPrice !== null) {
      if (p.priceInr <= maxPrice) score += 25;
      else score -= 50;
    }

    if (!p.inStock) score -= 20;

    return { id: p.id, score };
  });

  const matching = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  const matchedIds = matching.slice(0, 12).map((s) => s.id);

  // Dynamic refinements based on matched pieces
  const refinements: string[] = [];
  if (maxPrice === null) refinements.push('Under ₹8,000');
  if (!q.includes('heavyweight')) refinements.push('Heavyweight 500+ GSM');
  if (!q.includes('oversized') && !q.includes('wide')) refinements.push('Relaxed Oversized Fit');

  return {
    interpretation: `Matching "${query}" across archive silhouettes, fabric weights, and colorways.`,
    matchedIds: matchedIds.length > 0 ? matchedIds : catalog.slice(0, 4).map((p) => p.id),
    refinements: refinements.slice(0, 3),
    noMatchReason: matchedIds.length === 0 ? `No archive garments directly matched "${query}". Displaying curated archive highlights.` : '',
  };
}

function executeFallbackStylist(
  prompt: string,
  catalog: CatalogSnapshotItem[],
  _preferences?: SanitizedStylePreferences | null
): {
  headline: string;
  stylingNote: string;
  budgetNote: string;
  outfits: { title: string; rationale: string; items: { productId: string; reason: string }[] }[];
} {
  const hoodies = catalog.filter((p) => p.category === 'hoodies');
  const outerwear = catalog.filter((p) => p.category === 'outerwear');
  const tees = catalog.filter((p) => p.category === 'tees');
  const trousers = catalog.filter((p) => p.category === 'trousers');
  const footwear = catalog.filter((p) => p.category === 'footwear');
  const accessories = catalog.filter((p) => p.category === 'accessories');

  const top = hoodies[0] || tees[0] || catalog[0];
  const bottom = trousers[0] || catalog[1] || catalog[0];
  const layer = outerwear[0] || accessories[0] || catalog[2] || catalog[0];
  const shoe = footwear[0] || accessories[1] || catalog[3] || catalog[0];

  const items = [
    { productId: layer.id, reason: 'Architectural outer layer balancing structural drape.' },
    { productId: top.id, reason: 'Heavyweight core foundation piece with relaxed drop-shoulder cut.' },
    { productId: bottom.id, reason: 'Wide-leg silhouette grounding the uniform with clean stacking.' },
  ];
  if (shoe && shoe.id !== top.id && shoe.id !== bottom.id && shoe.id !== layer.id) {
    items.push({ productId: shoe.id, reason: 'Sculptural footwear anchoring the minimal palette.' });
  }

  const totalInr = items.reduce((sum, item) => {
    const prod = catalog.find((p) => p.id === item.productId);
    return sum + (prod?.priceInr || 0);
  }, 0);

  return {
    headline: 'Archive 04 Essential Uniform',
    stylingNote: `Composed for "${prompt || 'everyday editorial layering'}" with complementary fabric weights and tonal monochrome balance.`,
    budgetNote: `Selected 3–4 piece uniform totals ₹${totalInr.toLocaleString('en-IN')}.`,
    outfits: [
      {
        title: 'Minimalist Monolith Uniform',
        rationale: 'Engineered proportions pairing oversized structured fleece with tailored wide-leg trousers.',
        items,
      },
    ],
  };
}

function executeFallbackOutfitSuggestions(
  selectedProductIds: string[],
  catalog: CatalogSnapshotItem[]
): {
  summary: string;
  suggestions: { productId: string; role: string; reason: string }[];
} {
  const selectedSet = new Set(selectedProductIds);
  const candidates = catalog.filter((p) => !selectedSet.has(p.id));
  const suggestions: { productId: string; role: string; reason: string }[] = [];

  const roles = [
    { cat: 'trousers', role: 'Lower Uniform', reason: 'Wide-leg silhouette complementing the upper volume.' },
    { cat: 'outerwear', role: 'Protective Layer', reason: 'Weather-resistant bonded shell for evening contrast.' },
    { cat: 'footwear', role: 'Footwear Anchor', reason: 'Chunky architectural sole grounding the look.' },
    { cat: 'hoodies', role: 'Mid-Layer', reason: '520 GSM loopback cotton fleece providing structural shape.' },
    { cat: 'accessories', role: 'Utility Accents', reason: 'Tactile minimalist accessory completing the uniform.' },
  ];

  for (const r of roles) {
    if (suggestions.length >= 3) break;
    const match = candidates.find((c) => c.category === r.cat && !suggestions.some((s) => s.productId === c.id));
    if (match) {
      suggestions.push({
        productId: match.id,
        role: r.role,
        reason: r.reason,
      });
    }
  }

  return {
    summary: 'Complementary archive recommendations balancing silhouettes, GSM weight, and categories.',
    suggestions: suggestions.slice(0, 3),
  };
}

function executeFallbackProductAssist(
  product: CatalogSnapshotItem,
  question: string,
  catalog: CatalogSnapshotItem[]
): {
  answer: string;
  stylingTips: string[];
  fitGuidance: string;
  pairingIds: string[];
  limitationNote: string;
} {
  const isSizing = /size|fit|chart|measure|chest|waist|length/i.test(question);
  const sizeNotes = product.sizeChart && product.sizeChart.length > 0
    ? `Available in sizes ${product.sizes.join(', ')}. Verified size specifications: ${product.sizeChart.map((s) => `${s.size}: Chest ${s.chestCm ?? '-'}cm, Length ${s.lengthCm ?? '-'}cm`).join('; ')}.`
    : `Designed in our signature ${product.fit} cut across sizes ${product.sizes.join(', ')}. For an oversized drape, select your true size.`;

  const complementary = catalog
    .filter((p) => p.id !== product.id && p.category !== product.category)
    .slice(0, 3)
    .map((p) => p.id);

  return {
    answer: isSizing
      ? `The ${product.name} is engineered in a ${product.fit} silhouette from ${product.fabric} (${product.gsm}). ${sizeNotes}`
      : `The ${product.name} is constructed from premium ${product.fabric} (${product.gsm}) in our signature ${product.fit} silhouette. It layers cleanly with wide trousers and architectural outerwear.`,
    stylingTips: [
      `Pair with tonal dark monochrome pieces to highlight the ${product.gsm} texture.`,
      `Style with wide-leg or straight trousers to balance garment proportions.`,
      `Spot clean or dry clean recommended to preserve fabric density and shape.`,
    ],
    fitGuidance: `${product.fit} cut. ${product.measurementNote || 'True to oversized streetwear dimensions. Size down for a tailored straight fit.'}`,
    pairingIds: complementary,
    limitationNote: product.sizeChart && product.sizeChart.length > 0 ? '' : 'Garment measurements provided based on standard VANTA Archive specifications.',
  };
}

const BASE_SYSTEM_INSTRUCTION = `You are VANTA's editorial fashion stylist for a contemporary minimalist streetwear house (India, prices in INR ₹).
STRICT GROUNDING RULES:
1. Only reference products present in the supplied CATALOG JSON, using their exact "id" string.
2. NEVER invent product names, prices, links, colors, sizes, fabrics, GSM weights, discounts, or measurements that are not in CATALOG.
3. Recommend across all categories actually present in CATALOG (outerwear, hoodies, tees, trousers, footwear, accessories) to build complete head-to-toe uniforms when appropriate.
4. Cite exact per-SKU sizeChart measurements (in cm) and measurementNote when present for sizing/fit questions; only state measurements are unavailable for a specific item if its sizeChart field is absent.
5. Respect stock status: flag or avoid out-of-stock products when suggesting wearable outfits.
6. Tone: composed, architectural, restrained, editorial. No emojis, no hype words, no exclamation marks.
7. Return strictly valid JSON matching the requested schema.`;

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (omits X-Frame-Options to remain iframe-compatible)
  app.use((req, res, next) => {
    const rawReqId = req.get('x-request-id');
    const requestId =
      rawReqId && /^[a-zA-Z0-9_-]{4,64}$/.test(rawReqId)
        ? rawReqId
        : crypto.randomUUID();
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    const isProdReq = process.env.NODE_ENV === 'production';
    const proto = (req.get('x-forwarded-proto') || req.protocol || '').split(',')[0].trim().toLowerCase();
    if (isProdReq && (req.secure || proto === 'https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
    const start = Date.now();
    res.on('finish', () => {
      if (req.path === '/health') return;
      logEvent(res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info', 'api_request', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - start,
        requestId: String(res.getHeader('X-Request-Id') ?? ''),
      });
    });
    next();
  });

  app.use('/api', enforceSameOriginOnMutations);
  const standardJsonParser = express.json({ limit: '128kb' });
  const tryOnJsonParser = express.json({ limit: '10mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/tryon/generate') {
      tryOnJsonParser(req, res, next);
      return;
    }
    standardJsonParser(req, res, next);
  });

  // === SEO crawl files (served before SPA fallback) ===
  app.get('/robots.txt', (req, res) => {
    const base = resolveBaseUrl(req);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        `Sitemap: ${base}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const base = escapeXml(resolveBaseUrl(req));
    const nowDate = new Date().toISOString().slice(0, 10);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${base}/</loc>
    <lastmod>${nowDate}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  });

  // === Health & AI capability status (never exposes secrets) ===
  app.get('/api/health', (_req, res) => {
    const isProd = process.env.NODE_ENV === 'production';
    const emailReady = Boolean(process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim());
    const recoverySecretPersistent = Boolean(
      process.env.CART_RECOVERY_SECRET && process.env.CART_RECOVERY_SECRET.trim().length >= 16
    );
    res.json({
      status: 'ok',
      mode: isProd ? 'production' : 'development',
      uptimeSec: Math.round((Date.now() - SERVER_STARTED_AT) / 1000),
      timestamp: new Date().toISOString(),
      services: {
        ai: isGeminiConfigured(),
        email: emailReady,
        paymentGateway: false,
        scheduler: false,
        firebaseAuthCheck: Boolean(FIREBASE_PROJECT_ID),
        cartRecoverySecretPersistent: recoverySecretPersistent,
        virtualTryOn: isTryOnConfigured(),
      },
    });
  });

  // === Frontend Error Telemetry (PII-free structured server logging) ===
  app.post('/api/observability/error', errorLogRateLimit, (req, res) => {
    const source = clipStr(req.body?.source, 40) || 'client';
    const name = clipStr(req.body?.name, 80) || 'Error';
    const message = clipStr(req.body?.message, 240);
    const view = clipStr(req.body?.view, 60);
    logEvent('error', 'client_error_report', { source, name, view, hasMessage: Boolean(message) });
    res.status(202).json({ recorded: true });
  });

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
        `CATALOG (${catalog.length} pieces): ${formatCatalogForPrompt(catalog)}`,
        'Propose 1 to 2 distinct, cohesive complete outfits (each 2 to 4 pieces from different categories, pairing apparel with footwear or accessories when suitable) grounded ONLY in CATALOG. If the user specifies a budget, keep total INR within it when feasible and explain honestly in budgetNote if no combination fits under that limit.',
      ]
        .filter(Boolean)
        .join('\n\n');

      let result: {
        headline?: string;
        stylingNote?: string;
        budgetNote?: string;
        outfits?: { title?: string; rationale?: string; items?: { productId?: string; reason?: string }[] }[];
      } | null = null;

      try {
        result = await callGeminiJson<{
          headline?: string;
          stylingNote?: string;
          budgetNote?: string;
          outfits?: { title?: string; rationale?: string; items?: { productId?: string; reason?: string }[] }[];
        }>({
          systemInstruction: BASE_SYSTEM_INSTRUCTION,
          prompt: userPrompt,
          schema,
          timeoutMs: 12000,
        });
      } catch (aiErr) {
        logEvent('warn', 'ai_stylist_fallback', {
          reason: (aiErr as Error)?.message || 'AI timeout or upstream issue',
          prompt,
        });
      }

      if (result && Array.isArray(result.outfits) && result.outfits.length > 0) {
        const outfits = result.outfits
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

        if (outfits.length > 0) {
          res.json({
            headline: clipStr(result.headline, 100) || 'Stylist Selection',
            stylingNote: clipStr(result.stylingNote, 360),
            budgetNote: clipStr(result.budgetNote, 240),
            outfits,
            provider: 'gemini',
            model: MODEL_NAME,
          });
          return;
        }
      }

      // Seamless fallback: creates cohesive head-to-toe uniform from catalog
      const fallback = executeFallbackStylist(prompt, catalog, preferences);
      res.json({
        headline: fallback.headline,
        stylingNote: fallback.stylingNote,
        budgetNote: fallback.budgetNote,
        outfits: fallback.outfits,
        provider: 'vanta-stylist-engine',
        model: 'editorial-curator',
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
        `CATALOG (${catalog.length} garments): ${formatCatalogForCompactPrompt(catalog)}`,
        'Return matchedIds ordered from best match to lowest match using exact CATALOG ids only. Match against category, fit, GSM weight, fabric, colorways, segment, priceInr, description, and stock status. Provide up to 3 concise follow-up refinement phrases (e.g., "Under ₹6,000", "Heavyweight fleece"). If nothing truly fits, return an empty matchedIds array and explain why honestly in noMatchReason.',
      ]
        .filter(Boolean)
        .join('\n\n');

      let result: {
        interpretation?: string;
        matchedIds?: string[];
        refinements?: string[];
        noMatchReason?: string;
      } | null = null;

      try {
        result = await callGeminiJson<{
          interpretation?: string;
          matchedIds?: string[];
          refinements?: string[];
          noMatchReason?: string;
        }>({
          systemInstruction: BASE_SYSTEM_INSTRUCTION,
          prompt: userPrompt,
          schema,
          thinkingLevel: 'minimal',
          timeoutMs: 8000,
        });
      } catch (aiErr) {
        logEvent('warn', 'ai_search_fallback', {
          reason: (aiErr as Error)?.message || 'AI timeout or upstream issue',
          query: queryText,
        });
      }

      if (result && Array.isArray(result.matchedIds) && result.matchedIds.length > 0) {
        const seen = new Set<string>();
        const matchedIds = result.matchedIds
          .map((id) => clipStr(id, 100))
          .filter((id) => {
            if (!validIds.has(id) || seen.has(id)) return false;
            seen.add(id);
            return true;
          })
          .slice(0, 12);

        res.json({
          interpretation: clipStr(result.interpretation, 240) || `Matches for "${queryText}"`,
          matchedIds,
          refinements: sanitizeStringArray(result.refinements, 4, 48),
          noMatchReason: clipStr(result.noMatchReason, 240),
          provider: 'gemini',
          model: MODEL_NAME,
        });
        return;
      }

      // Seamless fallback: accurately ranks catalog snapshot items by intent/keywords
      const fallback = executeFallbackSearch(queryText, catalog, preferences);
      res.json({
        interpretation: result?.interpretation ? clipStr(result.interpretation, 240) : fallback.interpretation,
        matchedIds: fallback.matchedIds,
        refinements: (result?.refinements && result.refinements.length > 0)
          ? sanitizeStringArray(result.refinements, 4, 48)
          : fallback.refinements,
        noMatchReason: fallback.noMatchReason,
        provider: 'vanta-semantic-matcher',
        model: 'catalog-matcher',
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
        `CATALOG: ${formatCatalogForCompactPrompt(catalog)}`,
        'Suggest 1 to 3 complementary pieces from CATALOG that are NOT already selected, balancing silhouette, fabric weight (GSM), color palette, and missing outfit categories (outerwear, hoodies/tees, trousers, footwear, accessories). Never invent items outside CATALOG.',
      ]
        .filter(Boolean)
        .join('\n\n');

      let result: {
        summary?: string;
        suggestions?: { productId?: string; role?: string; reason?: string }[];
      } | null = null;

      try {
        result = await callGeminiJson<{
          summary?: string;
          suggestions?: { productId?: string; role?: string; reason?: string }[];
        }>({
          systemInstruction: BASE_SYSTEM_INSTRUCTION,
          prompt: userPrompt,
          schema,
          thinkingLevel: 'low',
          timeoutMs: 10000,
        });
      } catch (aiErr) {
        logEvent('warn', 'ai_outfit_suggest_fallback', {
          reason: (aiErr as Error)?.message || 'AI timeout or upstream issue',
        });
      }

      if (result && Array.isArray(result.suggestions) && result.suggestions.length > 0) {
        const seen = new Set<string>();
        const suggestions = result.suggestions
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

        if (suggestions.length > 0) {
          res.json({
            summary: clipStr(result.summary, 260) || 'Recommended additions for your outfit.',
            suggestions,
            provider: 'gemini',
            model: MODEL_NAME,
          });
          return;
        }
      }

      // Seamless fallback: suggests missing category pieces from catalog
      const fallback = executeFallbackOutfitSuggestions(selectedProductIds, catalog);
      res.json({
        summary: fallback.summary,
        suggestions: fallback.suggestions,
        provider: 'vanta-stylist-engine',
        model: 'catalog-matcher',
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
        'Ground fitGuidance strictly in the product fit, GSM, fabric, available sizes, and exact sizeChart measurements (in cm) plus measurementNote when present. Cite concrete numbers from sizeChart for the relevant size(s). Only state measurements are missing in limitationNote if sizeChart is absent for this SKU. Choose up to 3 complementary pairingIds excluding the focus product id.',
      ]
        .filter(Boolean)
        .join('\n\n');

      let result: {
        answer?: string;
        stylingTips?: string[];
        fitGuidance?: string;
        pairingIds?: string[];
        limitationNote?: string;
      } | null = null;

      try {
        result = await callGeminiJson<{
          answer?: string;
          stylingTips?: string[];
          fitGuidance?: string;
          pairingIds?: string[];
          limitationNote?: string;
        }>({
          systemInstruction: BASE_SYSTEM_INSTRUCTION,
          prompt: userPrompt,
          schema,
          timeoutMs: 10000,
        });
      } catch (aiErr) {
        logEvent('warn', 'ai_product_assist_fallback', {
          reason: (aiErr as Error)?.message || 'AI timeout or upstream issue',
          productId,
        });
      }

      if (result && result.answer) {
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
          answer: clipStr(result.answer, 650),
          stylingTips: sanitizeStringArray(result.stylingTips, 4, 240),
          fitGuidance: clipStr(result.fitGuidance, 600),
          pairingIds,
          limitationNote: clipStr(result.limitationNote, 260),
          provider: 'gemini',
          model: MODEL_NAME,
        });
        return;
      }

      // Seamless fallback: ground guidance in target garment cut, fabric, and measurements
      const fallback = executeFallbackProductAssist(target, question, catalog);
      res.json({
        answer: fallback.answer,
        stylingTips: fallback.stylingTips,
        fitGuidance: fallback.fitGuidance,
        pairingIds: fallback.pairingIds,
        limitationNote: fallback.limitationNote,
        provider: 'vanta-stylist-engine',
        model: 'catalog-matcher',
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // === Phase 5: Growth Provider Readiness (never exposes secrets) ===
  const ephemeralRecoverySecret = crypto.randomBytes(32).toString('hex');
  function getRecoverySecret(): string {
    const envSecret = process.env.CART_RECOVERY_SECRET?.trim();
    return envSecret && envSecret.length >= 16 ? envSecret : ephemeralRecoverySecret;
  }

  function isEmailConfigured(): boolean {
    const key = process.env.RESEND_API_KEY?.trim();
    const from = process.env.RESEND_FROM_EMAIL?.trim();
    return Boolean(key && from);
  }

  app.get('/api/growth/status', (_req, res) => {
    res.json({
      aiConfigured: isGeminiConfigured(),
      emailConfigured: isEmailConfigured(),
      emailProvider: isEmailConfigured() ? 'resend' : 'none',
      paymentGatewayConfigured: false,
      paymentGatewayNote:
        'Orders are recorded as Demonstration / Unpaid — live gift card purchases and atomic payment-time redemptions require a configured payment gateway.',
      schedulerConfigured: false,
      schedulerNote:
        'Automated abandoned cart follow-ups require an external cron/Cloud Scheduler plus a configured email provider.',
      cartRecoverySecretPersistent: Boolean(
        process.env.CART_RECOVERY_SECRET && process.env.CART_RECOVERY_SECRET.trim().length >= 16
      ),
    });
  });

  // === Phase 5: Signed Abandoned Cart Recovery Token (HMAC-SHA256, Admin-only) ===
  app.post('/api/cart/recover-token', recoveryRateLimit, requireVerifiedAdmin, (req, res) => {
    try {
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const sanitized = rawItems
        .slice(0, 20)
        .map((it: Record<string, unknown>) => ({
          key: clipStr(it?.key, 120),
          productId: clipStr(it?.productId, 100),
          colorId: clipStr(it?.colorId, 60),
          size: clipStr(it?.size, 16),
          quantity: Math.max(1, Math.min(20, Math.round(Number(it?.quantity || 1)))),
        }))
        .filter((it: { key: string; productId: string; colorId: string; size: string }) =>
          Boolean(it.key && it.productId && it.colorId && it.size)
        );

      if (sanitized.length === 0) {
        res.status(400).json({ error: 'Cannot generate recovery link for an empty bag.' });
        return;
      }

      const payloadObj = {
        v: 1,
        exp: Date.now() + 7 * 86_400_000,
        items: sanitized,
      };
      const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
      const sig = crypto
        .createHmac('sha256', getRecoverySecret())
        .update(payloadB64)
        .digest('base64url');
      const token = `${payloadB64}.${sig}`;
      res.json({ token, expiresAt: new Date(payloadObj.exp).toISOString() });
    } catch {
      res.status(500).json({ error: 'Unable to create cart recovery token.' });
    }
  });

  app.post('/api/cart/recover-verify', recoveryRateLimit, (req, res) => {
    try {
      const token = clipStr(req.body?.token, 4000);
      const parts = token.split('.');
      if (parts.length !== 2) {
        res.status(400).json({ valid: false, error: 'Invalid recovery link format.' });
        return;
      }
      const [payloadB64, providedSig] = parts;
      const expectedSig = crypto
        .createHmac('sha256', getRecoverySecret())
        .update(payloadB64)
        .digest('base64url');

      const a = Buffer.from(providedSig, 'utf8');
      const b = Buffer.from(expectedSig, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ valid: false, error: 'Recovery token signature is invalid.' });
        return;
      }

      const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        v?: number;
        exp?: number;
        items?: unknown[];
      };
      if (!decoded.exp || decoded.exp < Date.now()) {
        res.status(410).json({ valid: false, error: 'Recovery link has expired.' });
        return;
      }
      res.json({ valid: true, items: Array.isArray(decoded.items) ? decoded.items : [] });
    } catch {
      res.status(400).json({ valid: false, error: 'Unable to verify recovery token.' });
    }
  });

  // === Phase 5: Honest Transactional Email Dispatch (Resend API, Admin-only) ===
  app.post('/api/notifications/email', emailRateLimit, requireVerifiedAdmin, async (req, res) => {
    const to = clipStr(req.body?.to, 160);
    const subject = clipStr(req.body?.subject, 140);
    const message = clipStr(req.body?.message, 2000);

    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
      res.status(400).json({ status: 'failed', delivered: false, error: 'Valid recipient email required.' });
      return;
    }
    if (!subject || !message) {
      res.status(400).json({ status: 'failed', delivered: false, error: 'Subject and message are required.' });
      return;
    }

    if (!isEmailConfigured()) {
      res.status(200).json({
        status: 'not-configured',
        delivered: false,
        provider: 'none',
        message: 'Email provider is not configured (set RESEND_API_KEY and RESEND_FROM_EMAIL on server).',
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const apiKey = process.env.RESEND_API_KEY!.trim();
      const from = process.env.RESEND_FROM_EMAIL!.trim();
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          text: message,
        }),
      });
      if (!resp.ok) {
        logEvent('warn', 'email_provider_rejected', { status: resp.status, provider: 'resend' });
        res.status(502).json({
          status: 'failed',
          delivered: false,
          provider: 'resend',
          error: `Email provider rejected request (HTTP ${resp.status}).`,
        });
        return;
      }
      const data = (await resp.json().catch(() => ({}))) as { id?: string };
      res.json({ status: 'sent', delivered: true, provider: 'resend', id: data.id });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      logEvent('error', 'email_provider_error', { timeout: isAbort, provider: 'resend' });
      res.status(isAbort ? 504 : 502).json({
        status: 'failed',
        delivered: false,
        provider: 'resend',
        error: isAbort
          ? 'Email provider request timed out.'
          : 'Unable to reach email provider right now.',
      });
    } finally {
      clearTimeout(timer);
    }
  });

  // === Phase 9: Virtual Try-On Readiness & Generation (strict validation, zero mock output) ===
  app.get('/api/tryon/status', (_req, res) => {
    res.json(getTryOnStatus());
  });

  app.post('/api/tryon/generate', tryOnRateLimit, async (req, res) => {
    try {
      const result = await generateVirtualTryOn(
        {
          personImageDataUrl: typeof req.body?.personImageDataUrl === 'string' ? req.body.personImageDataUrl : '',
          garmentAssetPath: clipStr(req.body?.garmentAssetPath, 240),
          garmentCategory: clipStr(req.body?.garmentCategory, 40).toLowerCase(),
          garmentName: clipStr(req.body?.garmentName, 120),
          colorName: clipStr(req.body?.colorName, 64),
          colorHex: clipStr(req.body?.colorHex, 16),
          hasDedicatedVariantPhoto: Boolean(req.body?.hasDedicatedVariantPhoto),
          productId: clipStr(req.body?.productId, 100),
          colorId: clipStr(req.body?.colorId, 64),
          consentAccepted: req.body?.consentAccepted === true,
        },
        __dirname
      );
      logEvent('info', 'tryon_generated', {
        provider: result.provider,
        category: result.category,
        cached: result.cached,
        fallbackUsed: result.fallbackUsed,
        processingMs: result.processingMs,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof TryOnServiceError) {
        logEvent(err.status >= 500 ? 'warn' : 'info', 'tryon_error', {
          code: err.code,
          status: err.status,
        });
        res.status(err.status).json({
          error: err.message,
          code: err.code,
        });
        return;
      }
      logEvent('error', 'tryon_unexpected_error', {});
      res.status(502).json({
        error: 'Unable to complete virtual try-on request right now.',
        code: 'TRYON_UPSTREAM_ERROR',
      });
    }
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  // Safe JSON error handler (prevents HTML stack traces on malformed JSON or oversized bodies)
  app.use((err: { status?: number; type?: string }, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request payload.', code: 'INVALID_JSON' });
      return;
    }
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.', code: 'PAYLOAD_TOO_LARGE' });
      return;
    }
    const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
    logEvent('error', 'unhandled_express_error', { path: req.path, status });
    res.status(status).json({ error: 'An unexpected server error occurred.', code: 'INTERNAL_ERROR' });
  });

  // === Frontend serving ===
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result?.code) {
            next();
            return;
          }
          const patched = result.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled when DISABLE_HMR=true */'
          );
          res.setHeader('Content-Type', 'text/javascript');
          res.setHeader('Cache-Control', 'no-cache');
          res.send(patched);
        } catch {
          next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const assetsDir = path.join(distDir, 'assets');
    if (fs.existsSync(assetsDir)) {
      app.use('/assets', express.static(assetsDir, { maxAge: '1y', immutable: true }));
    }
    app.use(express.static(distDir, { maxAge: '1h', index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Build output not found. Run npm run build first.');
      }
    });
  }

  // Startup environment readiness audit (never logs secret values)
  const recoverySecretPersistent = Boolean(
    process.env.CART_RECOVERY_SECRET && process.env.CART_RECOVERY_SECRET.trim().length >= 16
  );
  const emailConfigured = Boolean(
    process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim()
  );
  const appUrlConfigured = Boolean(process.env.APP_URL?.trim() && process.env.APP_URL.trim() !== 'MY_APP_URL');
  logEvent('info', 'startup_env_audit', {
    mode: isProd ? 'production' : 'development',
    port: PORT,
    firebaseProjectConfigured: Boolean(FIREBASE_PROJECT_ID),
    adminAllowlistCount: getAllowedAdminEmails().size,
    aiConfigured: isGeminiConfigured(),
    emailConfigured,
    cartRecoverySecretPersistent: recoverySecretPersistent,
    appUrlConfigured,
    paymentGatewayConfigured: false,
    virtualTryOnConfigured: isTryOnConfigured(),
    virtualTryOnFallbackConfigured: isTryOnFallbackConfigured(),
  });
  if (isProd && !recoverySecretPersistent) {
    logEvent('warn', 'env_warning_ephemeral_recovery_secret', {
      note: 'Set CART_RECOVERY_SECRET (>=16 chars) so signed cart recovery links survive restarts.',
    });
  }
  if (isProd && !appUrlConfigured) {
    logEvent('warn', 'env_warning_missing_app_url', {
      note: 'Set APP_URL to your canonical https:// production domain.',
    });
  }
  if (isProd && !FIREBASE_PROJECT_ID) {
    logEvent('warn', 'env_warning_missing_firebase_project_id', {
      note: 'Set FIREBASE_PROJECT_ID or include firebase-applet-config.json for admin token verification.',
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

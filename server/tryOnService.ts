import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cleanEnv } from './env';
import { kvGetJson, kvSetJson } from './kvStore';

export type TryOnProviderId = 'hf-free' | 'genlook' | 'fashn' | 'custom' | 'none';
export type TryOnCategory = 'tops' | 'bottoms' | 'one-pieces';

export const TRYON_MAX_UPLOAD_BYTES = 6 * 1024 * 1024; // 6 MB
export const TRYON_MIN_DIMENSION = 256;
export const TRYON_MAX_DIMENSION = 4096;
export const TRYON_MAX_CONCURRENT_JOBS = 2;
export const TRYON_TIMEOUT_MS = 65_000;
const TRYON_PRIMARY_WITH_FALLBACK_TIMEOUT_MS = 45_000;
const TRYON_CACHE_TTL_MS = 10 * 60_000;
const TRYON_CACHE_MAX_ENTRIES = 12;
const GENLOOK_GARMENT_CACHE_TTL_MS = 6 * 24 * 60 * 60_000;
const GENLOOK_GARMENT_CACHE_MAX_ENTRIES = 50;

export const PRODUCT_CATEGORY_TO_TRYON: Record<string, TryOnCategory> = {
  outerwear: 'tops',
  hoodies: 'tops',
  tees: 'tops',
  trousers: 'bottoms',
};

const IDM_VTON_BASE = 'https://yisol-idm-vton.hf.space';
const OOTD_BASE = 'https://levihsu-ootdiffusion.hf.space';
const GENLOOK_API_BASE = 'https://api.genlook.app/tryon/v1';

export interface TryOnConfigStatus {
  configured: boolean;
  provider: TryOnProviderId;
  model: string | null;
  topsModel: string | null;
  bottomsModel: string | null;
  fallbackConfigured: boolean;
  fallbackProvider: TryOnProviderId | null;
  supportedProductCategories: string[];
  maxUploadBytes: number;
  acceptedMimeTypes: string[];
  minDimension: number;
  maxDimension: number;
  requiresPaidKey: boolean;
  commercialReady: boolean;
  storagePolicy: string;
  licenseNotice: string;
  usage: {
    activeJobs: number;
    maxConcurrentJobs: number;
    totalRequests: number;
    successfulGenerations: number;
    failedRequests: number;
    cacheHits: number;
    fallbackCalls: number;
  };
}

export interface TryOnGenerateInput {
  personImageDataUrl: string;
  garmentAssetPath: string;
  garmentCategory: string;
  garmentName: string;
  colorName: string;
  colorHex: string;
  hasDedicatedVariantPhoto: boolean;
  productId: string;
  colorId: string;
  consentAccepted: boolean;
}

export interface TryOnGenerateResult {
  resultImageDataUrl: string;
  provider: TryOnProviderId;
  model: string;
  category: TryOnCategory;
  processingMs: number;
  cached: boolean;
  variantAdaptedFromBase: boolean;
  fallbackUsed: boolean;
  fallbackReason?: string;
}

interface ParsedImageInfo {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  buffer: Buffer;
  width: number;
  height: number;
}

export class TryOnServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'TRYON_ERROR') {
    super(message);
    this.name = 'TryOnServiceError';
    this.status = status;
    this.code = code;
  }
}

const usageStats = {
  activeJobs: 0,
  totalRequests: 0,
  successfulGenerations: 0,
  failedRequests: 0,
  cacheHits: 0,
  fallbackCalls: 0,
};

const resultCache = new Map<
  string,
  {
    expiresAt: number;
    dataUrl: string;
    provider: TryOnProviderId;
    model: string;
    category: TryOnCategory;
    fallbackUsed: boolean;
    fallbackReason?: string;
  }
>();

const genlookGarmentUrlCache = new Map<string, { expiresAt: number; imageUrl: string }>();

const inFlightRequests = new Map<string, Promise<TryOnGenerateResult>>();

function getProviderConfig(): {
  provider: TryOnProviderId;
  apiKey: string;
  apiUrl: string;
  model: string;
  hfToken: string;
  genlookApiKey: string;
} {
  const rawProvider = cleanEnv(process.env.VTON_PROVIDER).toLowerCase();
  const apiKey = cleanEnv(process.env.VTON_API_KEY);
  const apiUrl = cleanEnv(process.env.VTON_API_URL);
  const model = cleanEnv(process.env.VTON_MODEL);
  const hfToken = cleanEnv(process.env.HF_TOKEN);
  const genlookApiKey = cleanEnv(process.env.GENLOOK_API_KEY);

  if (rawProvider === 'fashn' && apiKey.length >= 8) {
    return {
      provider: 'fashn',
      apiKey,
      apiUrl: 'https://api.fashn.ai/v1',
      model: model || 'tryon-v1.6',
      hfToken,
      genlookApiKey,
    };
  }

  if (rawProvider === 'custom' && apiKey.length >= 8 && isSafeExternalHttpsUrl(apiUrl)) {
    return {
      provider: 'custom',
      apiKey,
      apiUrl,
      model: model || 'custom-vton',
      hfToken,
      genlookApiKey,
    };
  }

  if (rawProvider === 'genlook' && genlookApiKey.length >= 12) {
    return {
      provider: 'genlook',
      apiKey: genlookApiKey,
      apiUrl: GENLOOK_API_BASE,
      model: 'genlook/tryon-v1',
      hfToken,
      genlookApiKey,
    };
  }

  if (rawProvider === 'none' || rawProvider === 'disabled') {
    return { provider: 'none', apiKey: '', apiUrl: '', model: '', hfToken: '', genlookApiKey: '' };
  }

  // Default: free public open-source virtual try-on models on Hugging Face Spaces (zero paid API key)
  // with optional server-side Genlook API fallback if GENLOOK_API_KEY is configured.
  return {
    provider: 'hf-free',
    apiKey: '',
    apiUrl: IDM_VTON_BASE,
    model: 'yisol/IDM-VTON (tops) · levihsu/OOTDiffusion (bottoms)',
    hfToken,
    genlookApiKey: genlookApiKey.length >= 12 ? genlookApiKey : '',
  };
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isTryOnConfigured(): boolean {
  return getProviderConfig().provider !== 'none';
}

export function isTryOnFallbackConfigured(): boolean {
  const cfg = getProviderConfig();
  return cfg.provider === 'hf-free' && cfg.genlookApiKey.length >= 12;
}

export function getTryOnStatus(): TryOnConfigStatus {
  const cfg = getProviderConfig();
  const isFree = cfg.provider === 'hf-free';
  const fallbackConfigured = isFree && cfg.genlookApiKey.length >= 12;
  return {
    configured: cfg.provider !== 'none',
    provider: cfg.provider,
    model: cfg.provider === 'none' ? null : cfg.model,
    topsModel: isFree ? 'yisol/IDM-VTON' : cfg.model || null,
    bottomsModel: isFree ? 'levihsu/OOTDiffusion' : cfg.model || null,
    fallbackConfigured,
    fallbackProvider: fallbackConfigured ? 'genlook' : null,
    supportedProductCategories: Object.keys(PRODUCT_CATEGORY_TO_TRYON),
    maxUploadBytes: TRYON_MAX_UPLOAD_BYTES,
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    minDimension: TRYON_MIN_DIMENSION,
    maxDimension: TRYON_MAX_DIMENSION,
    requiresPaidKey: cfg.provider === 'genlook' || cfg.provider === 'fashn' || cfg.provider === 'custom',
    commercialReady: cfg.provider === 'genlook' || cfg.provider === 'fashn' || cfg.provider === 'custom',
    storagePolicy: isFree
      ? fallbackConfigured
        ? 'VANTA never saves uploaded photos to disk or public URLs. Photos are sent temporarily over HTTPS to free public Hugging Face Spaces first, and only to Genlook (fallback) if the free queue is unavailable.'
        : 'VANTA never saves uploaded photos to disk or public URLs. Photos are sent temporarily over HTTPS to free public Hugging Face Space inference endpoints solely to generate your preview.'
      : 'Ephemeral in-memory processing only. Uploaded photographs and generated previews are never written to disk or exposed via public URLs.',
    licenseNotice: isFree
      ? 'Free community models (IDM-VTON / OOTDiffusion) carry non-commercial research licenses (CC-BY-NC-SA-4.0) and shared ZeroGPU queue limits. Switch to Fashn, Genlook, or a licensed self-hosted endpoint before commercial scale.'
      : cfg.provider === 'none'
        ? 'Virtual try-on is currently disabled by server configuration.'
        : `Commercial API provider configured (${cfg.provider}).`,
    usage: {
      activeJobs: usageStats.activeJobs,
      maxConcurrentJobs: TRYON_MAX_CONCURRENT_JOBS,
      totalRequests: usageStats.totalRequests,
      successfulGenerations: usageStats.successfulGenerations,
      failedRequests: usageStats.failedRequests,
      cacheHits: usageStats.cacheHits,
      fallbackCalls: usageStats.fallbackCalls,
    },
  };
}

function readPngSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return width && height ? { width, height } : null;
}

function readJpegSize(buf: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) return null;
    const marker = buf[offset + 1];
    offset += 2;
    if (marker === 0xd8 || marker === 0xd9) continue;
    if (offset + 2 > buf.length) return null;
    const length = buf.readUInt16BE(offset);
    if (length < 2 || offset + length > buf.length) return null;
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2 || marker === 0xc3) {
      if (offset + 7 > buf.length) return null;
      const height = buf.readUInt16BE(offset + 3);
      const width = buf.readUInt16BE(offset + 5);
      return width && height ? { width, height } : null;
    }
    offset += length;
  }
  return null;
}

function readWebpSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  const fourcc = buf.toString('ascii', 12, 16);
  if (fourcc === 'VP8X' && buf.length >= 30) {
    return {
      width: 1 + buf.readUIntLE(24, 3),
      height: 1 + buf.readUIntLE(27, 3),
    };
  }
  if (fourcc === 'VP8 ' && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return width && height ? { width, height } : null;
  }
  if (fourcc === 'VP8L' && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

export function validateAndInspectImageBuffer(buf: Buffer): ParsedImageInfo {
  if (buf.length === 0) {
    throw new TryOnServiceError('Uploaded image is empty.', 400, 'EMPTY_IMAGE');
  }
  if (buf.length > TRYON_MAX_UPLOAD_BYTES) {
    throw new TryOnServiceError('Uploaded image exceeds the 6 MB maximum size.', 413, 'IMAGE_TOO_LARGE');
  }

  let mimeType: ParsedImageInfo['mimeType'] | null = null;
  let size: { width: number; height: number } | null = null;

  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    mimeType = 'image/png';
    size = readPngSize(buf);
  } else if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    mimeType = 'image/jpeg';
    size = readJpegSize(buf);
  } else if (
    buf.length >= 16 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    mimeType = 'image/webp';
    size = readWebpSize(buf);
  }

  if (!mimeType) {
    throw new TryOnServiceError(
      'Unsupported file content. Upload a valid JPEG, PNG, or WebP photograph.',
      400,
      'UNSUPPORTED_FORMAT'
    );
  }
  if (!size) {
    throw new TryOnServiceError(
      'Could not read image dimensions. The file appears corrupted.',
      400,
      'CORRUPTED_IMAGE'
    );
  }
  if (size.width < TRYON_MIN_DIMENSION || size.height < TRYON_MIN_DIMENSION) {
    throw new TryOnServiceError(
      `Image resolution (${size.width}×${size.height}) is too low. Minimum ${TRYON_MIN_DIMENSION}×${TRYON_MIN_DIMENSION}px required.`,
      400,
      'IMAGE_TOO_SMALL'
    );
  }
  if (size.width > TRYON_MAX_DIMENSION || size.height > TRYON_MAX_DIMENSION) {
    throw new TryOnServiceError(
      `Image resolution (${size.width}×${size.height}) exceeds the ${TRYON_MAX_DIMENSION}px maximum.`,
      400,
      'IMAGE_TOO_LARGE_DIMENSIONS'
    );
  }

  return { mimeType, buffer: buf, width: size.width, height: size.height };
}

function parseDataUrl(dataUrl: string): ParsedImageInfo {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!match) {
    throw new TryOnServiceError(
      'Invalid image payload. Please upload a JPEG, PNG, or WebP photograph.',
      400,
      'INVALID_DATA_URL'
    );
  }
  const base64Clean = match[2].replace(/\s+/g, '');
  if (base64Clean.length > Math.ceil((TRYON_MAX_UPLOAD_BYTES * 4) / 3) + 64) {
    throw new TryOnServiceError('Uploaded image exceeds the 6 MB maximum size.', 413, 'IMAGE_TOO_LARGE');
  }
  return validateAndInspectImageBuffer(Buffer.from(base64Clean, 'base64'));
}

function resolveGarmentImageInfo(assetPath: string, rootDir: string): ParsedImageInfo {
  const clean = assetPath.trim().replace(/^\/+/, '');
  if (!/^src\/assets\/images\/[a-zA-Z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(clean)) {
    throw new TryOnServiceError(
      'Garment image path is not an authorized VANTA studio asset.',
      400,
      'INVALID_GARMENT_ASSET'
    );
  }
  const baseName = path.basename(clean);
  const candidates = [
    path.resolve(rootDir, 'src', 'assets', 'images', baseName),
    path.resolve(rootDir, 'dist', 'src', 'assets', 'images', baseName),
  ];
  const allowedDirs = [
    path.resolve(rootDir, 'src', 'assets', 'images') + path.sep,
    path.resolve(rootDir, 'dist', 'src', 'assets', 'images') + path.sep,
  ];
  for (const candidate of candidates) {
    const insideAllowed = allowedDirs.some((d) => candidate.startsWith(d));
    if (insideAllowed && fs.existsSync(candidate)) {
      return validateAndInspectImageBuffer(fs.readFileSync(candidate));
    }
  }
  throw new TryOnServiceError(
    'Unable to locate the studio garment photograph on the server.',
    404,
    'GARMENT_ASSET_NOT_FOUND'
  );
}

async function getCachedResult(cacheKey: string) {
  const hit = resultCache.get(cacheKey);
  if (hit) {
    if (Date.now() <= hit.expiresAt) return hit;
    resultCache.delete(cacheKey);
  }
  const remote = await kvGetJson<{
    expiresAt: number;
    dataUrl: string;
    provider: TryOnProviderId;
    model: string;
    category: TryOnCategory;
    fallbackUsed: boolean;
    fallbackReason?: string;
  }>(`tryon:res:${cacheKey}`);
  if (remote && Date.now() <= remote.expiresAt) {
    return remote;
  }
  return null;
}

async function storeCachedResult(
  cacheKey: string,
  entry: {
    dataUrl: string;
    provider: TryOnProviderId;
    model: string;
    category: TryOnCategory;
    fallbackUsed: boolean;
    fallbackReason?: string;
  }
): Promise<void> {
  const now = Date.now();
  for (const [key, value] of resultCache.entries()) {
    if (now > value.expiresAt) resultCache.delete(key);
  }
  if (resultCache.size >= TRYON_CACHE_MAX_ENTRIES) {
    const oldest = resultCache.keys().next().value;
    if (oldest) resultCache.delete(oldest);
  }
  const record = {
    ...entry,
    expiresAt: now + TRYON_CACHE_TTL_MS,
  };
  resultCache.set(cacheKey, record);
  // Keep distributed KV payloads bounded (skip >2MB base64 blobs)
  if (record.dataUrl.length <= 2_000_000) {
    await kvSetJson(`tryon:res:${cacheKey}`, record, Math.floor(TRYON_CACHE_TTL_MS / 1000));
  }
}

async function fetchOutputImageAsDataUrl(urlOrData: string, headers?: Record<string, string>): Promise<string> {
  if (urlOrData.startsWith('data:image/')) {
    const parsed = parseDataUrl(urlOrData);
    return `data:${parsed.mimeType};base64,${parsed.buffer.toString('base64')}`;
  }
  if (!isSafeExternalHttpsUrl(urlOrData)) {
    throw new TryOnServiceError('Provider returned an invalid output image URL.', 502, 'INVALID_PROVIDER_OUTPUT');
  }
  const resp = await fetch(urlOrData, {
    headers,
    signal: AbortSignal.timeout(20_000),
  });
  if (!resp.ok) {
    throw new TryOnServiceError(
      `Failed to retrieve generated image (HTTP ${resp.status}).`,
      502,
      'PROVIDER_DOWNLOAD_FAILED'
    );
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  const inspected = validateAndInspectImageBuffer(buf);
  return `data:${inspected.mimeType};base64,${buf.toString('base64')}`;
}

async function uploadToGradio(
  baseUrl: string,
  apiPrefix: string,
  info: ParsedImageInfo,
  filename: string,
  authHeaders: Record<string, string>
): Promise<{
  path: string;
  url: string;
  orig_name: string;
  size: number;
  mime_type: string;
  is_stream: boolean;
  meta: { _type: 'gradio.FileData' };
}> {
  const fd = new FormData();
  fd.append('files', new Blob([new Uint8Array(info.buffer)], { type: info.mimeType }), filename);
  const resp = await fetch(`${baseUrl}${apiPrefix}/upload`, {
    method: 'POST',
    headers: authHeaders,
    body: fd,
    signal: AbortSignal.timeout(20_000),
  });
  if (!resp.ok) {
    throw new TryOnServiceError(
      `Failed to upload images to try-on model (HTTP ${resp.status}).`,
      502,
      'PROVIDER_UPLOAD_FAILED'
    );
  }
  const paths = (await resp.json()) as string[];
  const uploadedPath = Array.isArray(paths) ? paths[0] : '';
  if (!uploadedPath) {
    throw new TryOnServiceError('Try-on model did not accept uploaded image.', 502, 'PROVIDER_UPLOAD_FAILED');
  }
  return {
    path: uploadedPath,
    url: `${baseUrl}${apiPrefix}/file=${uploadedPath}`,
    orig_name: filename,
    size: info.buffer.length,
    mime_type: info.mimeType,
    is_stream: false,
    meta: { _type: 'gradio.FileData' },
  };
}

async function readGradioSseResult(
  sseUrl: string,
  authHeaders: Record<string, string>,
  timeoutMs: number
): Promise<unknown[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const sseResp = await fetch(sseUrl, {
      headers: { Accept: 'text/event-stream', ...authHeaders },
      signal: controller.signal,
    });
    if (!sseResp.ok || !sseResp.body) {
      throw new TryOnServiceError(
        `Try-on model stream failed (HTTP ${sseResp.status}).`,
        502,
        'PROVIDER_STREAM_FAILED'
      );
    }

    const reader = sseResp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let currentEvent = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          const rawData = line.slice(5).trim();
          if (currentEvent === 'complete') {
            await reader.cancel().catch(() => undefined);
            const parsed = JSON.parse(rawData) as unknown;
            if (!Array.isArray(parsed) || parsed.length === 0) {
              throw new TryOnServiceError('Model completed without returning an image.', 502, 'PROVIDER_EMPTY_OUTPUT');
            }
            return parsed;
          }
          if (currentEvent === 'error') {
            await reader.cancel().catch(() => undefined);
            let msg = 'Free GPU queue is busy right now. Please wait briefly and retry.';
            try {
              const errObj = JSON.parse(rawData) as { error?: string; title?: string };
              const rawErr = String(errObj?.error || errObj?.title || '');
              if (/no gpu|queue|quota|exceeded/i.test(rawErr)) {
                msg =
                  'The free community GPU queue is currently full (no GPU available). Retry in a moment, or set a free HF_TOKEN in server env for higher queue priority.';
                throw new TryOnServiceError(msg, 503, 'ZERO_GPU_BUSY');
              }
              if (rawErr) {
                msg = rawErr.replace(/<[^>]*>/g, '').trim().slice(0, 220);
              }
            } catch (inner) {
              if (inner instanceof TryOnServiceError) throw inner;
            }
            throw new TryOnServiceError(msg, 502, 'PROVIDER_GENERATION_FAILED');
          }
        }
      }
    }

    throw new TryOnServiceError(
      'Virtual try-on stream ended before returning a result. Please retry.',
      504,
      'PROVIDER_TIMEOUT'
    );
  } catch (err) {
    if (err instanceof TryOnServiceError) throw err;
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new TryOnServiceError(
        'Virtual try-on timed out waiting for the free GPU queue. Please retry shortly.',
        504,
        'PROVIDER_TIMEOUT'
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function runHfFreeIdmVton(
  personInfo: ParsedImageInfo,
  garmentInfo: ParsedImageInfo,
  garmentDescription: string,
  hfToken: string,
  timeoutMs = TRYON_TIMEOUT_MS
): Promise<{ dataUrl: string; model: string }> {
  const authHeaders: Record<string, string> = hfToken ? { Authorization: `Bearer ${hfToken}` } : {};
  const ext = (m: ParsedImageInfo['mimeType']) => (m === 'image/png' ? 'png' : m === 'image/webp' ? 'webp' : 'jpg');

  const [personFile, garmentFile] = await Promise.all([
    uploadToGradio(IDM_VTON_BASE, '', personInfo, `person.${ext(personInfo.mimeType)}`, authHeaders),
    uploadToGradio(IDM_VTON_BASE, '', garmentInfo, `garment.${ext(garmentInfo.mimeType)}`, authHeaders),
  ]);

  const callResp = await fetch(`${IDM_VTON_BASE}/call/tryon`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      data: [
        { background: personFile, layers: [], composite: null },
        garmentFile,
        garmentDescription,
        true, // auto-masking
        false, // preserve original framing
        24, // balanced denoise steps
        42, // reproducible seed
      ],
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!callResp.ok) {
    throw new TryOnServiceError(
      callResp.status === 429 || callResp.status === 503
        ? 'Free IDM-VTON queue is busy right now. Please retry shortly.'
        : `IDM-VTON returned HTTP ${callResp.status}.`,
      callResp.status === 429 || callResp.status === 503 ? 503 : 502,
      'PROVIDER_REJECTED'
    );
  }

  const callData = (await callResp.json()) as { event_id?: string };
  if (!callData.event_id) {
    throw new TryOnServiceError('IDM-VTON did not return a job ID.', 502, 'PROVIDER_NO_JOB_ID');
  }

  const outputs = await readGradioSseResult(
    `${IDM_VTON_BASE}/call/tryon/${encodeURIComponent(callData.event_id)}`,
    authHeaders,
    timeoutMs
  );
  const firstOut = outputs[0] as { url?: string; path?: string } | undefined;
  const outUrl =
    firstOut?.url || (firstOut?.path ? `${IDM_VTON_BASE}/file=${firstOut.path}` : '');
  if (!outUrl) {
    throw new TryOnServiceError('IDM-VTON completed without an output image URL.', 502, 'PROVIDER_EMPTY_OUTPUT');
  }
  const dataUrl = await fetchOutputImageAsDataUrl(outUrl, authHeaders);
  return { dataUrl, model: 'yisol/IDM-VTON' };
}

async function runHfFreeOotdBottoms(
  personInfo: ParsedImageInfo,
  garmentInfo: ParsedImageInfo,
  hfToken: string,
  timeoutMs = TRYON_TIMEOUT_MS
): Promise<{ dataUrl: string; model: string }> {
  const authHeaders: Record<string, string> = hfToken ? { Authorization: `Bearer ${hfToken}` } : {};
  const ext = (m: ParsedImageInfo['mimeType']) => (m === 'image/png' ? 'png' : m === 'image/webp' ? 'webp' : 'jpg');

  const [personFile, garmentFile] = await Promise.all([
    uploadToGradio(OOTD_BASE, '/gradio_api', personInfo, `person.${ext(personInfo.mimeType)}`, authHeaders),
    uploadToGradio(OOTD_BASE, '/gradio_api', garmentInfo, `garment.${ext(garmentInfo.mimeType)}`, authHeaders),
  ]);

  const callResp = await fetch(`${OOTD_BASE}/gradio_api/call/process_dc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      data: [personFile, garmentFile, 'Lower-body', 1, 20, 2, 42],
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!callResp.ok) {
    throw new TryOnServiceError(
      callResp.status === 429 || callResp.status === 503
        ? 'Free OOTDiffusion GPU queue is currently busy. Retry shortly or add a free HF_TOKEN.'
        : `OOTDiffusion returned HTTP ${callResp.status}.`,
      callResp.status === 429 || callResp.status === 503 ? 503 : 502,
      'PROVIDER_REJECTED'
    );
  }

  const callData = (await callResp.json()) as { event_id?: string };
  if (!callData.event_id) {
    throw new TryOnServiceError('OOTDiffusion did not return a job ID.', 502, 'PROVIDER_NO_JOB_ID');
  }

  const outputs = await readGradioSseResult(
    `${OOTD_BASE}/gradio_api/call/process_dc/${encodeURIComponent(callData.event_id)}`,
    authHeaders,
    timeoutMs
  );
  const list = Array.isArray(outputs[0]) ? outputs[0] : outputs;
  const firstEntry = list[0] as { image?: { url?: string; path?: string }; url?: string; path?: string } | undefined;
  const imgObj = firstEntry?.image ?? firstEntry;
  const outUrl =
    imgObj?.url || (imgObj?.path ? `${OOTD_BASE}/gradio_api/file=${imgObj.path}` : '');
  if (!outUrl) {
    throw new TryOnServiceError('OOTDiffusion completed without an output image URL.', 502, 'PROVIDER_EMPTY_OUTPUT');
  }
  const dataUrl = await fetchOutputImageAsDataUrl(outUrl, authHeaders);
  return { dataUrl, model: 'levihsu/OOTDiffusion' };
}

async function uploadToGenlook(
  apiKey: string,
  info: ParsedImageInfo,
  filename: string
): Promise<{ imageId: string; imageUrl: string }> {
  const fd = new FormData();
  fd.append('file', new Blob([new Uint8Array(info.buffer)], { type: info.mimeType }), filename);
  const resp = await fetch(`${GENLOOK_API_BASE}/images/upload`, {
    method: 'POST',
    headers: { 'x-api-key': apiKey },
    body: fd,
    signal: AbortSignal.timeout(20_000),
  });
  if (!resp.ok) {
    if (resp.status === 401 || resp.status === 403) {
      throw new TryOnServiceError(
        'Backup virtual try-on provider rejected credentials.',
        502,
        'GENLOOK_AUTH_ERROR'
      );
    }
    if (resp.status === 402) {
      throw new TryOnServiceError(
        'Backup virtual try-on credits are exhausted.',
        402,
        'GENLOOK_CREDITS_EXHAUSTED'
      );
    }
    if (resp.status === 429) {
      throw new TryOnServiceError(
        'Backup virtual try-on provider rate limit reached. Please retry shortly.',
        429,
        'GENLOOK_RATE_LIMITED'
      );
    }
    throw new TryOnServiceError(
      `Backup virtual try-on upload failed (HTTP ${resp.status}).`,
      502,
      'GENLOOK_UPLOAD_FAILED'
    );
  }
  const data = (await resp.json()) as { imageId?: string; imageUrl?: string };
  if (!data.imageId || !data.imageUrl || !isSafeExternalHttpsUrl(data.imageUrl)) {
    throw new TryOnServiceError('Backup virtual try-on upload returned invalid metadata.', 502, 'GENLOOK_UPLOAD_FAILED');
  }
  return { imageId: data.imageId, imageUrl: data.imageUrl };
}

async function runGenlookProvider(
  apiKey: string,
  personInfo: ParsedImageInfo,
  garmentInfo: ParsedImageInfo,
  garmentDesc: string,
  input: TryOnGenerateInput
): Promise<{ dataUrl: string; model: string }> {
  const ext = (m: ParsedImageInfo['mimeType']) => (m === 'image/png' ? 'png' : m === 'image/webp' ? 'webp' : 'jpg');
  const garmentHash = crypto.createHash('sha256').update(garmentInfo.buffer).digest('hex');
  const cachedGarment = genlookGarmentUrlCache.get(garmentHash);
  let validGarmentUrl =
    cachedGarment && Date.now() < cachedGarment.expiresAt ? cachedGarment.imageUrl : null;
  if (!validGarmentUrl) {
    const remoteGarment = await kvGetJson<{ imageUrl?: string; expiresAt?: number }>(
      `tryon:genlook:${garmentHash}`
    );
    if (remoteGarment?.imageUrl && (!remoteGarment.expiresAt || Date.now() < remoteGarment.expiresAt)) {
      validGarmentUrl = remoteGarment.imageUrl;
      genlookGarmentUrlCache.set(garmentHash, {
        imageUrl: remoteGarment.imageUrl,
        expiresAt: remoteGarment.expiresAt ?? Date.now() + GENLOOK_GARMENT_CACHE_TTL_MS,
      });
    }
  }

  const [personUpload, garmentUrl] = await Promise.all([
    uploadToGenlook(apiKey, personInfo, `person.${ext(personInfo.mimeType)}`),
    validGarmentUrl
      ? Promise.resolve(validGarmentUrl)
      : uploadToGenlook(apiKey, garmentInfo, `garment.${ext(garmentInfo.mimeType)}`).then(async (g) => {
          const now = Date.now();
          for (const [k, v] of genlookGarmentUrlCache.entries()) {
            if (now >= v.expiresAt) genlookGarmentUrlCache.delete(k);
          }
          if (genlookGarmentUrlCache.size >= GENLOOK_GARMENT_CACHE_MAX_ENTRIES) {
            const oldestKey = genlookGarmentUrlCache.keys().next().value;
            if (oldestKey) genlookGarmentUrlCache.delete(oldestKey);
          }
          const rec = {
            imageUrl: g.imageUrl,
            expiresAt: now + GENLOOK_GARMENT_CACHE_TTL_MS,
          };
          genlookGarmentUrlCache.set(garmentHash, rec);
          await kvSetJson(`tryon:genlook:${garmentHash}`, rec, Math.floor(GENLOOK_GARMENT_CACHE_TTL_MS / 1000));
          return g.imageUrl;
        }),
  ]);

  const resp = await fetch(`${GENLOOK_API_BASE}/try-on/sync`, {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      products: [
        {
          externalId: input.productId || 'vanta-item',
          title: input.garmentName || 'VANTA Garment',
          description: garmentDesc,
          images: [{ source: { url: garmentUrl } }],
        },
      ],
      person: {
        image: { source: { id: personUpload.imageId } },
      },
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!resp.ok) {
    if (resp.status === 402) {
      throw new TryOnServiceError(
        'Backup virtual try-on credits are exhausted.',
        402,
        'GENLOOK_CREDITS_EXHAUSTED'
      );
    }
    if (resp.status === 401 || resp.status === 403) {
      throw new TryOnServiceError(
        'Backup virtual try-on provider rejected credentials.',
        502,
        'GENLOOK_AUTH_ERROR'
      );
    }
    if (resp.status === 429) {
      throw new TryOnServiceError(
        'Backup virtual try-on provider rate limit reached. Please retry shortly.',
        429,
        'GENLOOK_RATE_LIMITED'
      );
    }
    throw new TryOnServiceError(
      `Backup virtual try-on request failed (HTTP ${resp.status}).`,
      502,
      'GENLOOK_GENERATION_FAILED'
    );
  }

  const data = (await resp.json()) as {
    status?: string;
    resultImageUrl?: string;
    error?: { message?: string } | string;
  };
  if (data.status && data.status !== 'COMPLETED') {
    throw new TryOnServiceError('Backup virtual try-on job did not complete.', 502, 'GENLOOK_GENERATION_FAILED');
  }
  if (!data.resultImageUrl) {
    throw new TryOnServiceError('Backup virtual try-on returned no output image.', 502, 'PROVIDER_EMPTY_OUTPUT');
  }
  const dataUrl = await fetchOutputImageAsDataUrl(data.resultImageUrl);
  return { dataUrl, model: 'genlook/tryon-v1' };
}

async function runFashnProvider(
  cfg: { apiKey: string; apiUrl: string; model: string },
  personDataUrl: string,
  garmentDataUrl: string,
  category: TryOnCategory
): Promise<{ dataUrl: string; model: string }> {
  const deadline = Date.now() + TRYON_TIMEOUT_MS;
  const runResp = await fetch(`${cfg.apiUrl}/run`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model_name: cfg.model,
      inputs: {
        model_image: personDataUrl,
        garment_image: garmentDataUrl,
        category,
        mode: 'balanced',
        garment_photo_type: 'model',
        nsfw_filter: true,
      },
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!runResp.ok) {
    throw new TryOnServiceError(
      `Virtual try-on provider rejected request (HTTP ${runResp.status}).`,
      runResp.status === 429 ? 429 : 502,
      runResp.status === 429 ? 'PROVIDER_RATE_LIMITED' : 'PROVIDER_REJECTED'
    );
  }
  const runData = (await runResp.json()) as { id?: string; error?: string };
  if (!runData.id) {
    throw new TryOnServiceError(runData.error || 'Provider did not return a job ID.', 502, 'PROVIDER_NO_JOB_ID');
  }
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const pollResp = await fetch(`${cfg.apiUrl}/status/${encodeURIComponent(runData.id)}`, {
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!pollResp.ok) {
      throw new TryOnServiceError(`Failed to poll job status (HTTP ${pollResp.status}).`, 502, 'PROVIDER_POLL_FAILED');
    }
    const statusData = (await pollResp.json()) as {
      status?: string;
      output?: string[];
      error?: { message?: string } | string;
    };
    if (statusData.status === 'completed') {
      const outputUrl = Array.isArray(statusData.output) ? statusData.output[0] : '';
      if (!outputUrl) throw new TryOnServiceError('Provider returned empty output.', 502, 'PROVIDER_EMPTY_OUTPUT');
      return { dataUrl: await fetchOutputImageAsDataUrl(outputUrl), model: cfg.model };
    }
    if (statusData.status === 'failed' || statusData.status === 'canceled') {
      const errMsg =
        typeof statusData.error === 'string'
          ? statusData.error
          : statusData.error?.message || 'Try-on generation failed at provider.';
      throw new TryOnServiceError(errMsg, 502, 'PROVIDER_GENERATION_FAILED');
    }
  }
  throw new TryOnServiceError('Virtual try-on generation timed out.', 504, 'PROVIDER_TIMEOUT');
}

async function runCustomProvider(
  cfg: { apiKey: string; apiUrl: string; model: string },
  personDataUrl: string,
  garmentDataUrl: string,
  category: TryOnCategory,
  input: TryOnGenerateInput
): Promise<{ dataUrl: string; model: string }> {
  const resp = await fetch(cfg.apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: cfg.model,
      person_image: personDataUrl,
      garment_image: garmentDataUrl,
      category,
      garment_name: input.garmentName,
      color_name: input.colorName,
      color_hex: input.colorHex,
      has_dedicated_variant_photo: input.hasDedicatedVariantPhoto,
    }),
    signal: AbortSignal.timeout(TRYON_TIMEOUT_MS),
  });
  if (!resp.ok) {
    throw new TryOnServiceError(`Custom VTON service returned HTTP ${resp.status}.`, 502, 'PROVIDER_REJECTED');
  }
  const data = (await resp.json()) as { image?: string; output_url?: string };
  const rawOutput = data.image || data.output_url || '';
  if (!rawOutput) throw new TryOnServiceError('Custom VTON service returned no image.', 502, 'PROVIDER_EMPTY_OUTPUT');
  return { dataUrl: await fetchOutputImageAsDataUrl(rawOutput), model: cfg.model };
}

export async function generateVirtualTryOn(
  input: TryOnGenerateInput,
  rootDir: string
): Promise<TryOnGenerateResult> {
  usageStats.totalRequests += 1;

  if (!input.consentAccepted) {
    usageStats.failedRequests += 1;
    throw new TryOnServiceError(
      'Explicit consent is required before processing your photograph.',
      400,
      'CONSENT_REQUIRED'
    );
  }

  const category = PRODUCT_CATEGORY_TO_TRYON[input.garmentCategory];
  if (!category) {
    usageStats.failedRequests += 1;
    throw new TryOnServiceError(
      'Garment-replacement try-on supports apparel only (outerwear, hoodies, tees, and trousers). Footwear and accessories use sizing & dimension previews instead.',
      400,
      'UNSUPPORTED_CATEGORY'
    );
  }

  const cfg = getProviderConfig();
  if (cfg.provider === 'none') {
    usageStats.failedRequests += 1;
    throw new TryOnServiceError('Virtual try-on is disabled by server configuration.', 503, 'VTON_UNCONFIGURED');
  }

  const personInfo = parseDataUrl(input.personImageDataUrl);
  const garmentInfo = resolveGarmentImageInfo(input.garmentAssetPath, rootDir);
  const canonicalPersonDataUrl = `data:${personInfo.mimeType};base64,${personInfo.buffer.toString('base64')}`;
  const canonicalGarmentDataUrl = `data:${garmentInfo.mimeType};base64,${garmentInfo.buffer.toString('base64')}`;

  const cacheKey = crypto
    .createHash('sha256')
    .update(personInfo.buffer)
    .update('|')
    .update(input.productId)
    .update('|')
    .update(input.colorId)
    .update('|')
    .update(category)
    .update('|')
    .update(cfg.provider)
    .digest('hex');

  const cached = await getCachedResult(cacheKey);
  if (cached) {
    usageStats.cacheHits += 1;
    return {
      resultImageDataUrl: cached.dataUrl,
      provider: cached.provider,
      model: cached.model,
      category: cached.category,
      processingMs: 0,
      cached: true,
      variantAdaptedFromBase: !input.hasDedicatedVariantPhoto,
      fallbackUsed: cached.fallbackUsed,
      fallbackReason: cached.fallbackReason,
    };
  }

  const existingJob = inFlightRequests.get(cacheKey);
  if (existingJob) {
    return existingJob;
  }

  if (usageStats.activeJobs >= TRYON_MAX_CONCURRENT_JOBS) {
    usageStats.failedRequests += 1;
    throw new TryOnServiceError(
      'Virtual try-on queue is currently busy. Please wait a moment and retry.',
      429,
      'TRYON_BUSY'
    );
  }

  const garmentDesc = `${input.garmentName} in ${input.colorName} (${input.garmentCategory})`;

  const jobPromise = (async (): Promise<TryOnGenerateResult> => {
    const started = Date.now();
    usageStats.activeJobs += 1;
    try {
      let usedProvider: TryOnProviderId = cfg.provider;
      let fallbackUsed = false;
      let fallbackReason: string | undefined;
      let generated: { dataUrl: string; model: string };

      if (cfg.provider === 'hf-free') {
        const primaryTimeout = cfg.genlookApiKey ? TRYON_PRIMARY_WITH_FALLBACK_TIMEOUT_MS : TRYON_TIMEOUT_MS;
        try {
          generated =
            category === 'bottoms'
              ? await runHfFreeOotdBottoms(personInfo, garmentInfo, cfg.hfToken, primaryTimeout)
              : await runHfFreeIdmVton(personInfo, garmentInfo, garmentDesc, cfg.hfToken, primaryTimeout);
        } catch (primaryErr) {
          if (!cfg.genlookApiKey) {
            throw primaryErr;
          }
          usageStats.fallbackCalls += 1;
          fallbackUsed = true;
          fallbackReason =
            primaryErr instanceof TryOnServiceError
              ? primaryErr.code === 'ZERO_GPU_BUSY' || primaryErr.code === 'PROVIDER_TIMEOUT'
                ? 'Free GPU queue was busy'
                : 'Free model was temporarily unavailable'
              : 'Free model was temporarily unavailable';
          try {
            generated = await runGenlookProvider(cfg.genlookApiKey, personInfo, garmentInfo, garmentDesc, input);
            usedProvider = 'genlook';
          } catch (fallbackErr) {
            const fbMsg =
              fallbackErr instanceof TryOnServiceError
                ? fallbackErr.message
                : 'Backup provider could not complete the request.';
            throw new TryOnServiceError(
              `Free GPU queue was busy and backup try-on failed: ${fbMsg}`,
              fallbackErr instanceof TryOnServiceError ? fallbackErr.status : 502,
              fallbackErr instanceof TryOnServiceError ? fallbackErr.code : 'FALLBACK_FAILED'
            );
          }
        }
      } else if (cfg.provider === 'genlook') {
        generated = await runGenlookProvider(cfg.genlookApiKey, personInfo, garmentInfo, garmentDesc, input);
      } else if (cfg.provider === 'fashn') {
        generated = await runFashnProvider(cfg, canonicalPersonDataUrl, canonicalGarmentDataUrl, category);
      } else {
        generated = await runCustomProvider(cfg, canonicalPersonDataUrl, canonicalGarmentDataUrl, category, input);
      }

      await storeCachedResult(cacheKey, {
        dataUrl: generated.dataUrl,
        provider: usedProvider,
        model: generated.model,
        category,
        fallbackUsed,
        fallbackReason,
      });
      usageStats.successfulGenerations += 1;
      return {
        resultImageDataUrl: generated.dataUrl,
        provider: usedProvider,
        model: generated.model,
        category,
        processingMs: Date.now() - started,
        cached: false,
        variantAdaptedFromBase: !input.hasDedicatedVariantPhoto,
        fallbackUsed,
        fallbackReason,
      };
    } catch (err) {
      usageStats.failedRequests += 1;
      throw err;
    } finally {
      usageStats.activeJobs -= 1;
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, jobPromise);
  return jobPromise;
}

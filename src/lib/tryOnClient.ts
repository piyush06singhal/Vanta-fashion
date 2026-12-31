import { Product, ProductCategory } from '../types';
import { auth } from './firebase';

export const TRYON_SUPPORTED_CATEGORIES: ReadonlySet<ProductCategory> = new Set([
  'outerwear',
  'hoodies',
  'tees',
  'trousers',
]);

export const TRYON_MAX_FILE_BYTES = 6 * 1024 * 1024; // 6 MB
export const TRYON_MIN_DIMENSION = 256;
export const TRYON_MAX_DIMENSION = 4096;
const CLIENT_MAX_EDGE_PX = 1600;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface TryOnStatusResponse {
  configured: boolean;
  provider: 'hf-free' | 'genlook' | 'fashn' | 'custom' | 'none';
  model: string | null;
  topsModel: string | null;
  bottomsModel: string | null;
  fallbackConfigured: boolean;
  fallbackProvider: 'hf-free' | 'genlook' | 'fashn' | 'custom' | 'none' | null;
  supportedProductCategories: string[];
  maxUploadBytes: number;
  acceptedMimeTypes: string[];
  minDimension: number;
  maxDimension: number;
  requiresPaidKey: boolean;
  commercialReady?: boolean;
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

export interface TryOnResultResponse {
  resultImageDataUrl: string;
  provider: 'hf-free' | 'genlook' | 'fashn' | 'custom' | 'none';
  model: string;
  category: 'tops' | 'bottoms' | 'one-pieces';
  processingMs: number;
  cached: boolean;
  variantAdaptedFromBase: boolean;
  fallbackUsed?: boolean;
  fallbackReason?: string;
}

export interface ValidatedUploadPhoto {
  dataUrl: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  originalName: string;
  mimeType: string;
  optimized: boolean;
}

export class TryOnClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'TRYON_ERROR') {
    super(message);
    this.name = 'TryOnClientError';
    this.status = status;
    this.code = code;
  }
}

export function isGarmentTryOnSupported(category: ProductCategory): boolean {
  return TRYON_SUPPORTED_CATEGORIES.has(category);
}

export function isTryOnEligible(product: Product): boolean {
  return Boolean(
    product &&
      (product.status ?? 'published') === 'published' &&
      TRYON_SUPPORTED_CATEGORIES.has(product.category)
  );
}

export function getTryOnPhotoGuidance(category: ProductCategory): {
  framing: string;
  tips: string[];
} {
  if (category === 'trousers') {
    return {
      framing: 'Full-body photo (waist through shoes clearly visible)',
      tips: [
        'Stand straight facing the camera in even, natural lighting.',
        'Avoid loose coats or objects obstructing your waist, hips, and legs.',
        'Plain or uncluttered background produces cleaner drape previews.',
      ],
    };
  }
  return {
    framing: 'Upper-body or full-body photo (shoulders to hips clearly visible)',
    tips: [
      'Face the camera directly with arms relaxed slightly away from your torso.',
      'Use bright, even lighting without strong backlighting or harsh shadows.',
      'Wear fitted base layers when possible for clearer garment replacement.',
    ],
  };
}

export async function fetchTryOnStatus(): Promise<TryOnStatusResponse> {
  const resp = await fetch('/api/tryon/status');
  if (!resp.ok) {
    throw new TryOnClientError('Unable to check virtual try-on service readiness.', resp.status, 'STATUS_ERROR');
  }
  return (await resp.json()) as TryOnStatusResponse;
}

export async function validateAndPreparePhoto(file: File): Promise<ValidatedUploadPhoto> {
  if (!file) {
    throw new TryOnClientError('Please select a photograph to upload.', 400, 'NO_FILE');
  }
  if (!ACCEPTED_TYPES.has(file.type.toLowerCase())) {
    throw new TryOnClientError(
      'Unsupported file format. Please upload a JPEG, PNG, or WebP photograph.',
      400,
      'UNSUPPORTED_FORMAT'
    );
  }
  if (file.size === 0) {
    throw new TryOnClientError('Selected image file is empty.', 400, 'EMPTY_FILE');
  }
  if (file.size > TRYON_MAX_FILE_BYTES) {
    throw new TryOnClientError(
      `File exceeds the 6 MB maximum (${(file.size / (1024 * 1024)).toFixed(1)} MB selected).`,
      413,
      'FILE_TOO_LARGE'
    );
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new TryOnClientError('Failed to read image file.', 400, 'READ_ERROR'));
    reader.readAsDataURL(file);
  });

  if (!rawDataUrl) {
    throw new TryOnClientError('Failed to read image data.', 400, 'READ_ERROR');
  }

  // Decode actual pixels to reject corrupted files & check real dimensions
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () =>
      reject(
        new TryOnClientError(
          'This file could not be decoded as a valid photograph. Please choose another JPEG, PNG, or WebP image.',
          400,
          'CORRUPTED_IMAGE'
        )
      );
    el.src = rawDataUrl;
  });

  const width = img.naturalWidth;
  const height = img.naturalHeight;

  if (width < TRYON_MIN_DIMENSION || height < TRYON_MIN_DIMENSION) {
    throw new TryOnClientError(
      `Resolution (${width}×${height}px) is too low. Please upload a photo at least ${TRYON_MIN_DIMENSION}×${TRYON_MIN_DIMENSION}px.`,
      400,
      'IMAGE_TOO_SMALL'
    );
  }
  if (width > TRYON_MAX_DIMENSION || height > TRYON_MAX_DIMENSION) {
    throw new TryOnClientError(
      `Resolution (${width}×${height}px) exceeds the ${TRYON_MAX_DIMENSION}px limit.`,
      400,
      'IMAGE_TOO_LARGE'
    );
  }

  // Optimize oversized mobile captures smoothly (max 1600px longest edge) without upscaling
  const maxEdge = Math.max(width, height);
  if (maxEdge > CLIENT_MAX_EDGE_PX) {
    const scale = CLIENT_MAX_EDGE_PX / maxEdge;
    const targetW = Math.round(width * scale);
    const targetH = Math.round(height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      const optimizedDataUrl = canvas.toDataURL(outputMime, 0.9);
      return {
        dataUrl: optimizedDataUrl,
        width: targetW,
        height: targetH,
        fileSizeBytes: Math.round((optimizedDataUrl.length * 3) / 4),
        originalName: file.name,
        mimeType: outputMime,
        optimized: true,
      };
    }
  }

  return {
    dataUrl: rawDataUrl,
    width,
    height,
    fileSizeBytes: file.size,
    originalName: file.name,
    mimeType: file.type,
    optimized: false,
  };
}

export async function requestVirtualTryOn(params: {
  personImageDataUrl: string;
  product: Product;
  colorId: string;
  consentAccepted: boolean;
  signal?: AbortSignal;
}): Promise<TryOnResultResponse> {
  const color = params.product.colors.find((c) => c.id === params.colorId) ?? params.product.colors[0];
  const dedicatedVariantImg = params.product.colorImages?.[color.id];
  const garmentAssetPath = dedicatedVariantImg || params.product.primaryImage;

  const user = auth.currentUser;
  if (!user) {
    throw new TryOnClientError(
      'Please sign in with a verified account to generate a Virtual Try-On preview.',
      401,
      'AUTH_REQUIRED'
    );
  }
  const idToken = await user.getIdToken();

  const resp = await fetch('/api/tryon/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    signal: params.signal,
    body: JSON.stringify({
      personImageDataUrl: params.personImageDataUrl,
      garmentAssetPath,
      garmentCategory: params.product.category,
      garmentName: params.product.name,
      colorName: color.name,
      colorHex: color.hex,
      hasDedicatedVariantPhoto: Boolean(dedicatedVariantImg),
      productId: params.product.id,
      colorId: color.id,
      consentAccepted: params.consentAccepted,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as Partial<TryOnResultResponse> & {
    error?: string;
    code?: string;
  };
  if (!resp.ok || !data.resultImageDataUrl) {
    throw new TryOnClientError(
      data.error || 'Virtual try-on request failed.',
      resp.status,
      data.code || 'TRYON_ERROR'
    );
  }
  return data as TryOnResultResponse;
}

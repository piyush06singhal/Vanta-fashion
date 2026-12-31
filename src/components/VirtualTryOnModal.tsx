import { ChangeEvent, DragEvent, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, Loader2, RefreshCw, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { Product } from '../types';
import { formatInr } from '../data/catalog';
import {
  TryOnClientError,
  TryOnResultResponse,
  TryOnStatusResponse,
  ValidatedUploadPhoto,
  fetchTryOnStatus,
  getTryOnPhotoGuidance,
  isGarmentTryOnSupported,
  requestVirtualTryOn,
  validateAndPreparePhoto,
} from '../lib/tryOnClient';
import { formatMeasurementCm, getActiveSizeChartColumns } from '../utils/sizeChart';
import { EditorialImage } from './EditorialImage';
import { TryOnComparison } from './TryOnComparison';

interface VirtualTryOnModalProps {
  open: boolean;
  product: Product;
  initialColorId: string;
  onSelectColor: (colorId: string) => void;
  onClose: () => void;
}

export function VirtualTryOnModal({
  open,
  product,
  initialColorId,
  onSelectColor,
  onClose,
}: VirtualTryOnModalProps) {
  const [status, setStatus] = useState<TryOnStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [colorId, setColorId] = useState(initialColorId);
  const [photo, setPhoto] = useState<ValidatedUploadPhoto | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [validatingPhoto, setValidatingPhoto] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [genError, setGenError] = useState<string | null>(null);
  const [result, setResult] = useState<TryOnResultResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setColorId(initialColorId);
  }, [initialColorId, product.id]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setStatusError(null);
    void fetchTryOnStatus()
      .then((res) => {
        if (active) setStatus(res);
      })
      .catch(() => {
        if (active) setStatusError('Unable to check virtual try-on service status right now.');
      });
    return () => {
      active = false;
    };
  }, [open]);

  // Real elapsed timer while upstream provider processes
  useEffect(() => {
    if (!generating) {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [generating]);

  // ESC closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const activeColor = product.colors.find((c) => c.id === colorId) ?? product.colors[0];
  const dedicatedVariantImg = product.colorImages?.[activeColor.id];
  const referenceImageSrc = dedicatedVariantImg || product.primaryImage;
  const guidance = getTryOnPhotoGuidance(product.category);
  const isAvailable = (product.status ?? 'published') === 'published';
  const garmentVtonSupported = isGarmentTryOnSupported(product.category);
  const sizeChartColumns = getActiveSizeChartColumns(product.sizeChart);

  const processFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setGenError(null);
    setValidatingPhoto(true);
    try {
      const prepared = await validateAndPreparePhoto(file);
      setPhoto(prepared);
      setResult(null);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to validate this image. Please try another file.'
      );
    } finally {
      setValidatingPhoto(false);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    void processFile(e.dataTransfer.files?.[0]);
  };

  const handleColorSwitch = (nextColorId: string) => {
    setColorId(nextColorId);
    onSelectColor(nextColorId);
    setResult(null);
    setGenError(null);
  };

  const handleRemovePhoto = () => {
    abortRef.current?.abort();
    setPhoto(null);
    setResult(null);
    setUploadError(null);
    setGenError(null);
  };

  const handleGenerate = async () => {
    if (!garmentVtonSupported || !photo || !consentAccepted || !status?.configured || !isAvailable) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setGenerating(true);
    setGenError(null);
    try {
      const res = await requestVirtualTryOn({
        personImageDataUrl: photo.dataUrl,
        product,
        colorId: activeColor.id,
        consentAccepted,
        signal: controller.signal,
      });
      setResult(res);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      if (err instanceof TryOnClientError) {
        setGenError(err.message);
      } else {
        setGenError('Virtual try-on request failed. Please retry in a moment.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const providerConfigured = Boolean(status?.configured);
  const isFreeProvider = status?.provider === 'hf-free';
  const activeModelLabel =
    product.category === 'trousers'
      ? status?.bottomsModel || 'levihsu/OOTDiffusion'
      : status?.topsModel || 'yisol/IDM-VTON';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#080808]/88 p-3 backdrop-blur-md sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Virtual Try-On — ${product.name}`}
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative my-auto max-h-[92vh] w-full max-w-5xl overflow-y-auto border border-[#F2F0EB]/16 bg-[#080808] text-[#F2F0EB]"
          >
            {/* Header */}
            <div className="sticky top-0 z-20 flex items-start justify-between gap-4 border-b border-[#F2F0EB]/14 bg-[#080808]/95 px-5 py-4 backdrop-blur-sm md:px-8 md:py-5">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#B6B0A7]">
                  {garmentVtonSupported ? 'Virtual Try-On' : 'Fit & Dimension Preview'} · {product.sku}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold uppercase leading-none sm:text-3xl">
                  {product.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close virtual try-on"
                className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#F2F0EB]/20 text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-6 p-5 md:p-8">
              {/* Honest Provider Readiness Banner */}
              {garmentVtonSupported && statusError && (
                <div className="flex items-start gap-3 border border-[#7A2E2A] bg-[#241211] p-4 text-xs text-[#F2F0EB]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E6A29E]" />
                  <p>{statusError}</p>
                </div>
              )}

              {garmentVtonSupported && status && !status.configured && (
                <div className="flex items-start gap-3 border border-[#F2F0EB]/25 bg-[#141414] p-4 text-xs leading-relaxed text-[#CFC9BF]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F2F0EB]" />
                  <div className="space-y-1">
                    <p className="font-semibold uppercase tracking-[0.14em] text-[#F2F0EB]">
                      Try-On Provider Disabled
                    </p>
                    <p>
                      Virtual try-on is currently disabled by server configuration—VANTA never generates fake or simulated previews. You can still test photo validation, framing guidance, and colourway selection below.
                    </p>
                  </div>
                </div>
              )}

              {!garmentVtonSupported ? (
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-5">
                    <div className="aspect-[3/4] w-full overflow-hidden border border-[#F2F0EB]/16 bg-[#141414]">
                      <EditorialImage
                        src={referenceImageSrc}
                        alt={`${product.name} — ${activeColor.name}`}
                        objectPosition={product.primaryObjectPosition}
                        filterClass={dedicatedVariantImg ? undefined : activeColor.filterClass}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {product.colors.map((c) => {
                        const selected = c.id === activeColor.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleColorSwitch(c.id)}
                            className={`inline-flex h-9 items-center gap-2 border px-3 text-[10px] uppercase tracking-[0.14em] transition-colors ${
                              selected
                                ? 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808]'
                                : 'border-[#F2F0EB]/22 text-[#CFC9BF] hover:border-[#F2F0EB]/60'
                            }`}
                          >
                            <span
                              className="h-3 w-3 border border-black/20"
                              style={{ backgroundColor: c.hex }}
                            />
                            <span>{c.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-5 lg:col-span-7">
                    <div className="flex items-start gap-3 border border-[#F2F0EB]/24 bg-[#141414] p-4 text-xs leading-relaxed text-[#CFC9BF]">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F2F0EB]" />
                      <div className="space-y-1">
                        <p className="font-semibold uppercase tracking-[0.14em] text-[#F2F0EB]">
                          Torso AI Try-On Not Applicable for {product.category}
                        </p>
                        <p>
                          Image-based garment replacement models (IDM-VTON / OOTDiffusion) are trained strictly for tops and trousers. To avoid inaccurate overlays on your photo, VANTA blocks {product.category} from garment-replacement try-on and provides exact dimensional specs below.
                        </p>
                      </div>
                    </div>

                    <div className="border border-[#F2F0EB]/18 bg-[#121211] p-5">
                      <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#B6B0A7]">
                        Fit &amp; Material Notes
                      </p>
                      <p className="mt-2 text-sm text-[#F2F0EB]">{product.fit}</p>
                      <p className="mt-1 text-xs text-[#B6B0A7]">
                        {product.gsm} — {product.fabric}
                      </p>
                      {product.measurementNote && (
                        <p className="mt-2 text-xs text-[#CFC9BF]">{product.measurementNote}</p>
                      )}
                    </div>

                    {product.sizeChart && product.sizeChart.length > 0 && sizeChartColumns.length > 0 && (
                      <div className="overflow-x-auto border border-[#F2F0EB]/18">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#F2F0EB]/14 bg-[#141414] font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#B6B0A7]">
                            <tr>
                              <th className="px-4 py-2.5">Size</th>
                              {sizeChartColumns.map((col) => (
                                <th key={col.key} className="px-4 py-2.5">
                                  {col.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F2F0EB]/10">
                            {product.sizeChart.map((row) => (
                              <tr key={row.size}>
                                <td className="px-4 py-2.5 font-mono-tabular font-semibold text-[#F2F0EB]">
                                  {row.size}
                                </td>
                                {sizeChartColumns.map((col) => (
                                  <td key={col.key} className="px-4 py-2.5 font-mono-tabular text-[#CFC9BF]">
                                    {formatMeasurementCm(row[col.key])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={onClose}
                      className="h-11 w-full bg-[#F2F0EB] px-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] hover:bg-[#D5CFC6]"
                    >
                      Return to Product
                    </button>
                  </div>
                </div>
              ) : status && status.configured && isFreeProvider && (
                <div className="flex items-start gap-3 border border-[#F2F0EB]/20 bg-[#131312] p-4 text-xs leading-relaxed text-[#CFC9BF]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F2F0EB]" />
                  <div className="space-y-1">
                    <p className="font-semibold uppercase tracking-[0.14em] text-[#F2F0EB]">
                      Research Preview Mode · {activeModelLabel} (Non-Commercial License)
                    </p>
                    <p>
                      Powered by public Hugging Face ZeroGPU Spaces (CC-BY-NC-SA-4.0, ~20–60s). Shared GPU queues can occasionally time out. For commercial production traffic, configure a licensed provider (<span className="font-mono-tabular text-[#F2F0EB]">fashn</span>, <span className="font-mono-tabular text-[#F2F0EB]">genlook</span>, or <span className="font-mono-tabular text-[#F2F0EB]">custom</span>) via server environment variables.
                      {product.category === 'trousers'
                        ? ' Bottom-garment previews use levihsu/OOTDiffusion, which experiences higher anonymous queue wait times.'
                        : ''}
                      {status.fallbackConfigured
                        ? ' Automatic Genlook API backup is active if the free queue is unavailable.'
                        : ''}
                    </p>
                  </div>
                </div>
              )}

              {garmentVtonSupported && (result && photo ? (
                <div className="space-y-6">
                  <TryOnComparison
                    originalPhotoUrl={photo.dataUrl}
                    generatedImageUrl={result.resultImageDataUrl}
                    garmentImageUrl={referenceImageSrc}
                    garmentName={product.name}
                    colorName={activeColor.name}
                    onRemoveResult={() => setResult(null)}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F2F0EB]/14 pt-4">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#B6B0A7]">
                      {result.cached
                        ? `Served from short-lived session cache · ${result.model}`
                        : `Rendered via ${result.model}${result.fallbackUsed ? ' (automatic fallback)' : ''} (${Math.max(1, Math.round(result.processingMs / 1000))}s)`}
                      {result.variantAdaptedFromBase ? ' · Tone adapted from base studio photo' : ''}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="h-10 border border-[#F2F0EB]/25 px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB] hover:border-[#F2F0EB]"
                      >
                        Replace Photo
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        className="h-10 bg-[#F2F0EB] px-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#080808] hover:bg-[#D5CFC6]"
                      >
                        Return to Product
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                  {/* Left: Photo Upload & Validation */}
                  <div className="space-y-4 lg:col-span-7">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleInputChange}
                      className="hidden"
                    />

                    {!photo ? (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragActive(true);
                        }}
                        onDragLeave={() => setDragActive(false)}
                        onDrop={handleDrop}
                        className={`flex min-h-[340px] flex-col items-center justify-center border border-dashed p-8 text-center transition-colors ${
                          dragActive
                            ? 'border-[#F2F0EB] bg-[#1A1A1A]'
                            : 'border-[#F2F0EB]/28 bg-[#101010]'
                        }`}
                      >
                        {validatingPhoto ? (
                          <Loader2 className="h-7 w-7 animate-spin text-[#F2F0EB]" />
                        ) : (
                          <Upload className="h-7 w-7 text-[#B6B0A7]" />
                        )}
                        <p className="mt-4 text-sm font-medium text-[#F2F0EB]">
                          {validatingPhoto ? 'Validating image format & dimensions…' : 'Upload Your Photograph'}
                        </p>
                        <p className="mt-1.5 max-w-xs text-xs text-[#B6B0A7]">
                          {guidance.framing}. JPEG, PNG, or WebP · Max 6 MB (256px–4096px).
                        </p>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={validatingPhoto}
                          className="mt-6 h-11 bg-[#F2F0EB] px-6 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#CFC9BF] disabled:opacity-50"
                        >
                          Choose Photo
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="relative aspect-[3/4] max-h-[420px] w-full overflow-hidden border border-[#F2F0EB]/18 bg-[#111111]">
                          <img
                            src={photo.dataUrl}
                            alt="Uploaded customer preview"
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#B6B0A7]">
                          <span className="font-mono-tabular">
                            {photo.width}×{photo.height}px · {Math.round(photo.fileSizeBytes / 1024)} KB
                            {photo.optimized ? ' (optimized for mobile)' : ''}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="inline-flex h-8 items-center gap-1.5 border border-[#F2F0EB]/25 px-3 text-[10px] uppercase tracking-[0.14em] text-[#F2F0EB] hover:border-[#F2F0EB]"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>Replace</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleRemovePhoto}
                              className="inline-flex h-8 items-center gap-1.5 border border-[#F2F0EB]/20 px-3 text-[10px] uppercase tracking-[0.14em] text-[#B6B0A7] hover:text-[#F2F0EB]"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {uploadError && (
                      <div className="flex items-start gap-2.5 border border-[#7A2E2A] bg-[#241211] p-3 text-xs text-[#F2F0EB]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E6A29E]" />
                        <p>{uploadError}</p>
                      </div>
                    )}

                    <div className="border border-[#F2F0EB]/18 bg-[#131312] p-4">
                      <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#C4BEB4]">
                        Photo Guidance · {product.category}
                      </p>
                      <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#CFC9BF]">
                        {guidance.tips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Right: Selected Garment, Variant, Consent & Action */}
                  <div className="flex flex-col justify-between gap-6 lg:col-span-5">
                    <div className="space-y-5">
                      <div className="flex gap-4 border border-[#F2F0EB]/18 bg-[#131312] p-3">
                        <div className="aspect-[3/4] w-24 shrink-0 overflow-hidden bg-[#1A1A1A]">
                          <EditorialImage
                            src={referenceImageSrc}
                            alt={`${product.name} — ${activeColor.name}`}
                            objectPosition={product.primaryObjectPosition}
                            filterClass={dedicatedVariantImg ? undefined : activeColor.filterClass}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#B6B0A7]">
                            {product.gsm} · {product.category}
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[#F2F0EB]">{product.name}</p>
                          <p className="mt-0.5 font-mono-tabular text-xs text-[#CFC9BF]">
                            {formatInr(product.priceInr)}
                          </p>
                          <p className="mt-2 text-[11px] text-[#B6B0A7]">
                            Variant: <span className="text-[#F2F0EB]">{activeColor.name}</span>
                          </p>
                        </div>
                      </div>

                      {/* Variant Selector */}
                      <div>
                        <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#B6B0A7]">
                          Colourway Variant
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-2.5">
                          {product.colors.map((c) => {
                            const selected = c.id === activeColor.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => handleColorSwitch(c.id)}
                                className={`inline-flex h-9 items-center gap-2 border px-3 text-[10px] uppercase tracking-[0.14em] transition-colors ${
                                  selected
                                    ? 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808]'
                                    : 'border-[#F2F0EB]/22 text-[#CFC9BF] hover:border-[#F2F0EB]/60'
                                }`}
                              >
                                <span
                                  className="h-3 w-3 border border-black/20"
                                  style={{ backgroundColor: c.hex }}
                                />
                                <span>{c.name}</span>
                              </button>
                            );
                          })}
                        </div>
                        {!dedicatedVariantImg && (
                          <p className="mt-2 text-[11px] leading-relaxed text-[#B6B0A7]">
                            Note: No separate studio photograph is uploaded for {activeColor.name}. When live generation is active, the base studio garment image is referenced alongside this colourway specification.
                          </p>
                        )}
                      </div>

                      {/* Privacy Consent */}
                      <div className="border border-[#F2F0EB]/18 bg-[#131312] p-4">
                        <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#CFC9BF]">
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F2F0EB]" />
                          <div className="space-y-2">
                            <p className="font-semibold text-[#F2F0EB]">Privacy & Temporary Processing</p>
                            <p className="text-[11px] text-[#B6B0A7]">
                              {isFreeProvider
                                ? 'Your photograph is validated in your browser and never saved by VANTA to disk or public URLs. When you generate, it is sent temporarily over HTTPS to the third-party public Hugging Face Space strictly to produce this preview (non-commercial research models; avoid uploading sensitive personal photos).'
                                : 'Your photograph is validated in your browser and sent only when you click generate. VANTA never saves customer photos to disk, never exposes them via public URLs, and never uses them to train models.'}
                            </p>
                          </div>
                        </div>

                        <label className="mt-3 flex cursor-pointer items-start gap-2.5 border-t border-[#F2F0EB]/12 pt-3 text-xs text-[#F2F0EB]">
                          <input
                            type="checkbox"
                            checked={consentAccepted}
                            onChange={(e) => setConsentAccepted(e.target.checked)}
                            className="mt-0.5 accent-[#F2F0EB]"
                          />
                          <span>
                            I consent to temporary processing of this photo strictly to generate a virtual preview for this garment.
                          </span>
                        </label>
                      </div>

                      {genError && (
                        <div className="flex items-start gap-2.5 border border-[#7A2E2A] bg-[#241211] p-3 text-xs text-[#F2F0EB]">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E6A29E]" />
                          <p>{genError}</p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => void handleGenerate()}
                        disabled={!providerConfigured || !photo || !consentAccepted || generating || !isAvailable}
                        className="inline-flex h-12 w-full items-center justify-center gap-2 bg-[#F2F0EB] px-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#D5CFC6] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {generating ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Processing with {activeModelLabel}… {elapsedSec}s</span>
                          </>
                        ) : providerConfigured ? (
                          <>
                            <Check className="h-4 w-4" />
                            <span>Generate Virtual Preview</span>
                          </>
                        ) : (
                          <span>Provider Setup Required</span>
                        )}
                      </button>

                      {generating && (
                        <button
                          type="button"
                          onClick={() => {
                            abortRef.current?.abort();
                            setGenerating(false);
                          }}
                          className="h-9 w-full border border-[#F2F0EB]/25 text-[10px] uppercase tracking-[0.16em] text-[#B6B0A7] hover:text-[#F2F0EB]"
                        >
                          Cancel Request
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

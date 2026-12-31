import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Heart,
  Maximize2,
  Ruler,
  ScanEye,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AudienceSegment,
  GarmentSize,
  Product,
  ProductCategory,
  StoreSettings,
  StylePreferences,
} from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';
import { ProductReviewsSection } from './ProductReviewsSection';
import { ProductAiAssistant } from './ProductAiAssistant';
import { VirtualTryOnModal } from './VirtualTryOnModal';
import { TurntableViewer } from './TurntableViewer';
import { isGarmentTryOnSupported } from '../lib/tryOnClient';
import {
  getCompleteTheLook,
  getFirstAvailableVariant,
  getSimilarProducts,
  getVariantStockCount,
} from '../utils/recommendations';
import { formatMeasurementCm, getActiveSizeChartColumns } from '../utils/sizeChart';

interface ProductPageProps {
  product: Product;
  allProducts: Product[];
  initialColorId?: string;
  isSaved: boolean;
  settings?: StoreSettings;
  stylePreferences?: StylePreferences | null;
  dismissedRecIds?: string[];
  onDismissRecommendation?: (productId: string) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToBag: (product: Product, colorId: string, size: GarmentSize) => void;
  onNavigateProduct: (product: Product, colorId?: string) => void;
  onNavigateCollection: (segment?: AudienceSegment, category?: 'all' | ProductCategory) => void;
  onGoBack: () => void;
}

type AccordionId = 'fit' | 'construction' | 'care' | 'shipping';

function getComplementaryProducts(current: Product, all: Product[]): Product[] {
  const others = all.filter((p) => p.id !== current.id);
  const preferredByCategory: Record<ProductCategory, string[]> = {
    outerwear: ['monolith-520-hoodie', 'pleated-cargo-trouser', 'monolith-leather-boot'],
    hoodies: ['pleated-cargo-trouser', 'storm-flap-shell-coat', 'monolith-low-runner'],
    tees: ['pleated-cargo-trouser', 'cropped-merino-zip', 'architectural-crossbody-bag'],
    trousers: ['cropped-merino-zip', 'monolith-leather-boot', 'merino-rib-beanie'],
    footwear: ['pleated-cargo-trouser', 'storm-flap-shell-coat', 'architectural-crossbody-bag'],
    accessories: ['brutalist-wool-overcoat', 'monolith-520-hoodie', 'monolith-leather-boot'],
  };
  const picks = preferredByCategory[current.category]
    .map((id) => others.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));
  if (picks.length >= 3) return picks.slice(0, 3);
  const extra = others.filter((p) => !picks.some((x) => x.id === p.id));
  return [...picks, ...extra].slice(0, 3);
}

export function ProductPage({
  product,
  allProducts,
  initialColorId,
  isSaved,
  settings,
  stylePreferences,
  dismissedRecIds = [],
  onDismissRecommendation,
  onToggleWishlist,
  onAddToBag,
  onNavigateProduct,
  onNavigateCollection,
  onGoBack,
}: ProductPageProps) {
  const defaultVariant = getFirstAvailableVariant(product);
  const [selectedColorId, setSelectedColorId] = useState<string>(
    initialColorId && product.colors.some((c) => c.id === initialColorId)
      ? initialColorId
      : defaultVariant.colorId
  );
  const [selectedSize, setSelectedSize] = useState<GarmentSize>(
    defaultVariant.size
  );
  const [activePlateIdx, setActivePlateIdx] = useState(0);
  const [openAccordion, setOpenAccordion] = useState<AccordionId | null>('fit');
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState<1 | 1.75 | 2.5>(1);
  const [lightboxPan, setLightboxPan] = useState({ x: 0, y: 0 });
  const [loupeEnabled, setLoupeEnabled] = useState(false);
  const [loupeState, setLoupeState] = useState<{ idx: number; xPct: number; yPct: number } | null>(null);
  const [showTryOn, setShowTryOn] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const plateRefs = useRef<(HTMLDivElement | null)[]>([]);
  const relatedRailRef = useRef<HTMLDivElement>(null);
  const mobileCarouselRef = useRef<HTMLDivElement>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const addTimerRef = useRef<number | null>(null);

  // Reset local variant/scroll state when navigating between products
  useEffect(() => {
    const validColor =
      initialColorId && product.colors.some((c) => c.id === initialColorId)
        ? initialColorId
        : product.colors[0].id;
    const firstInStockSize =
      product.sizes.find((sz) => {
        const count = getVariantStockCount(product, validColor, sz);
        return count === null || count > 0;
      }) ?? (product.sizes.includes('M') ? 'M' : product.sizes[0]);
    setSelectedColorId(validColor);
    setSelectedSize(firstInStockSize);
    setActivePlateIdx(0);
    setOpenAccordion('fit');
    setShowSizeGuide(false);
    setLightboxIdx(null);
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
    setLoupeState(null);
    setShowTryOn(false);
    setJustAdded(false);
    if (addTimerRef.current !== null) {
      window.clearTimeout(addTimerRef.current);
      addTimerRef.current = null;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [product, initialColorId]);

  useEffect(() => {
    return () => {
      if (addTimerRef.current !== null) {
        window.clearTimeout(addTimerRef.current);
      }
    };
  }, []);

  // Track which vertical editorial plate is in view on desktop
  useEffect(() => {
    const nodes = plateRefs.current.filter((el): el is HTMLDivElement => el !== null);
    if (nodes.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.plateIdx);
            if (!Number.isNaN(idx)) setActivePlateIdx(idx);
          }
        });
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0.1 }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [product.id]);

  // ESC closes size guide or lightbox
  useEffect(() => {
    if (!showSizeGuide && lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSizeGuide(false);
        setLightboxIdx(null);
      } else if (lightboxIdx !== null && e.key === 'ArrowRight') {
        setLightboxZoom(1);
        setLightboxPan({ x: 0, y: 0 });
        setLightboxIdx((i) => (i === null ? 0 : (i + 1) % product.views.length));
      } else if (lightboxIdx !== null && e.key === 'ArrowLeft') {
        setLightboxZoom(1);
        setLightboxPan({ x: 0, y: 0 });
        setLightboxIdx((i) =>
          i === null ? 0 : (i - 1 + product.views.length) % product.views.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSizeGuide, lightboxIdx, product.views.length]);

  const activeColor =
    product.colors.find((c) => c.id === selectedColorId) ?? product.colors[0];
  const garmentTryOnSupported = isGarmentTryOnSupported(product.category);
  const tryOnEligible = (product.status ?? 'published') === 'published';
  const activeColorFilter = product.colorImages?.[activeColor.id] ? undefined : activeColor.filterClass;
  const activeStock = getVariantStockCount(product, activeColor.id, selectedSize);
  const isVariantOutOfStock = activeStock !== null && activeStock <= 0;
  const freeShippingThreshold = settings?.freeShippingThresholdInr ?? 10000;

  useEffect(() => {
    const stockForCurrent = getVariantStockCount(product, activeColor.id, selectedSize);
    if (stockForCurrent !== null && stockForCurrent <= 0) {
      const fallbackSize = product.sizes.find((sz) => {
        const count = getVariantStockCount(product, activeColor.id, sz);
        return count === null || count > 0;
      });
      if (fallbackSize && fallbackSize !== selectedSize) {
        setSelectedSize(fallbackSize);
      }
    }
  }, [product, activeColor.id, selectedSize]);

  const complementary = useMemo(
    () => {
      const picks = getCompleteTheLook(product, allProducts, 3, dismissedRecIds);
      return picks.length > 0 ? picks : getComplementaryProducts(product, allProducts);
    },
    [product, allProducts, dismissedRecIds]
  );

  const relatedPieces = useMemo(
    () => getSimilarProducts(product, allProducts, 6, dismissedRecIds),
    [allProducts, product, dismissedRecIds]
  );

  const sizeChartColumns = useMemo(
    () => getActiveSizeChartColumns(product.sizeChart),
    [product.sizeChart]
  );

  const activeMeasurement = useMemo(
    () => product.sizeChart?.find((row) => row.size === selectedSize) ?? null,
    [product.sizeChart, selectedSize]
  );

  const handleAdd = () => {
    if (isVariantOutOfStock) return;
    onAddToBag(product, activeColor.id, selectedSize);
    setJustAdded(true);
    if (addTimerRef.current !== null) {
      window.clearTimeout(addTimerRef.current);
    }
    addTimerRef.current = window.setTimeout(() => setJustAdded(false), 1600);
  };

  const jumpToPlate = (idx: number) => {
    setActivePlateIdx(idx);
    const el = plateRefs.current[idx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const scrollRelatedRail = (dir: -1 | 1) => {
    const rail = relatedRailRef.current;
    if (!rail) return;
    rail.scrollBy({ left: dir * 360, behavior: 'smooth' });
  };

  const categoryLabel =
    product.category === 'tees'
      ? 'Essential Tees'
      : product.category.charAt(0).toUpperCase() + product.category.slice(1);

  return (
    <div className="min-h-screen bg-[#F2F0EB] pb-16 text-[#111111] lg:pb-0">
      {/* Dark Architectural Breadcrumb Band beneath Fixed Header */}
      <div className="bg-[#080808] pb-5 pt-24 text-[#F2F0EB] md:pt-28">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-4 border-t border-[#F2F0EB]/12 px-5 pt-5 text-[11px] uppercase tracking-[0.18em] md:px-10 lg:px-12">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#B6B0A7]">
            <button
              type="button"
              onClick={onGoBack}
              className="group inline-flex items-center gap-2 text-[#F2F0EB] transition-opacity hover:opacity-70"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>Back</span>
            </button>
            <span aria-hidden="true" className="text-[#A39D94]">
              /
            </span>
            <button
              type="button"
              onClick={() => onNavigateCollection('all', 'all')}
              className="transition-colors hover:text-[#F2F0EB]"
            >
              Collections
            </button>
            <span aria-hidden="true" className="text-[#A39D94]">
              /
            </span>
            <button
              type="button"
              onClick={() => onNavigateCollection('all', product.category)}
              className="transition-colors hover:text-[#F2F0EB]"
            >
              {categoryLabel}
            </button>
            <span aria-hidden="true" className="hidden text-[#A39D94] sm:inline">
              /
            </span>
            <span className="hidden font-mono-tabular text-[#F2F0EB]/90 sm:inline">
              {product.sku}
            </span>
          </div>

          <span className="hidden text-[#B8B2A8] md:inline">
            {product.collection}
            {product.editionNote ? ` · ${product.editionNote}` : ''}
          </span>
        </div>
      </div>

      {/* Primary Split Editorial Stage */}
      <section className="mx-auto w-full max-w-[1600px] px-0 sm:px-6 md:px-10 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:gap-12 xl:gap-16">
          {/* Left: Large Editorial Image Gallery */}
          <div className="lg:col-span-7">
            {/* Mobile Horizontal Snap Carousel */}
            <div className="relative lg:hidden">
              {product.turntableFrames && product.turntableFrames.length >= 8 && (
                <div className="p-4 pb-0">
                  <TurntableViewer
                    frames={product.turntableFrames}
                    productName={product.name}
                    filterClass={activeColorFilter}
                  />
                </div>
              )}
              <div
                ref={mobileCarouselRef}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (el.clientWidth > 0) {
                    const idx = Math.round(el.scrollLeft / el.clientWidth);
                    if (idx !== activePlateIdx && idx >= 0 && idx < product.views.length) {
                      setActivePlateIdx(idx);
                    }
                  }
                }}
                className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
              >
                {product.views.map((view, idx) => (
                  <div
                    key={`${product.id}-mob-${view.label}`}
                    className="relative w-full shrink-0 snap-center bg-[#DDD9D0]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setLightboxZoom(1);
                        setLightboxPan({ x: 0, y: 0 });
                        setLightboxIdx(idx);
                      }}
                      aria-label={`Zoom ${view.label}`}
                      className="block aspect-[3/4] w-full text-left"
                    >
                      <EditorialImage
                        src={view.src}
                        alt={`${product.name} — ${view.label}`}
                        objectPosition={view.objectPosition}
                        scale={view.scale ?? 1}
                        monochrome={view.monochrome}
                        filterClass={activeColorFilter}
                        priority={idx === 0}
                        className="h-full w-full"
                      />
                    </button>
                    <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-center justify-between">
                      <span className="border border-[#F2F0EB]/22 bg-[#080808]/88 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB]">
                        0{idx + 1} / 0{product.views.length} · {view.label}
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center border border-[#F2F0EB]/22 bg-[#080808]/88 text-[#F2F0EB]">
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 overflow-x-auto border-b border-[#111111]/12 bg-[#EAE6DE] px-4 py-3">
                {product.views.map((view, idx) => {
                  const isActive = idx === activePlateIdx;
                  return (
                    <button
                      key={view.label}
                      type="button"
                      onClick={() => {
                        setActivePlateIdx(idx);
                        const el = mobileCarouselRef.current;
                        if (el) {
                          el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
                        }
                      }}
                      className={`flex min-h-[44px] shrink-0 items-center gap-2 border px-2.5 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors ${
                        isActive
                          ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                          : 'border-[#111111]/25 bg-[#F2F0EB]/70 text-[#4B4742]'
                      }`}
                    >
                      <img
                        src={view.src}
                        alt=""
                        className={`h-8 w-6 object-cover object-top ${activeColorFilter ?? ''}`}
                      />
                      <span>{view.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Desktop Vertical Scrolling Editorial Plate Stack */}
            <div className="hidden lg:flex lg:gap-6 lg:py-12">
              {/* Minimal vertical plate index indicator */}
              <div className="sticky top-28 flex h-fit w-8 shrink-0 flex-col gap-4 pt-2">
                {product.views.map((view, idx) => {
                  const isActive = idx === activePlateIdx;
                  return (
                    <button
                      key={view.label}
                      type="button"
                      onClick={() => jumpToPlate(idx)}
                      aria-label={`Jump to ${view.label}`}
                      className="group flex flex-col items-start gap-1 text-left"
                    >
                      <span
                        className={`font-mono-tabular text-[11px] transition-colors ${
                          isActive ? 'font-semibold text-[#111111]' : 'text-[#6B665F] group-hover:text-[#111111]'
                        }`}
                      >
                        0{idx + 1}
                      </span>
                      <span
                        className={`h-[1.5px] transition-all duration-300 ${
                          isActive ? 'w-6 bg-[#111111]' : 'w-3 bg-[#111111]/25 group-hover:w-5'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Large vertical photography plates with optional detail loupe & conditional 360° turntable */}
              <div className="flex flex-1 flex-col gap-10">
                <div className="flex items-center justify-between border-b border-[#111111]/12 pb-3 text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                  <span>{product.views.length} Studio Plates</span>
                  <button
                    type="button"
                    onClick={() => {
                      setLoupeEnabled((v) => !v);
                      setLoupeState(null);
                    }}
                    className={`inline-flex h-8 items-center gap-1.5 border px-3 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                      loupeEnabled
                        ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                        : 'border-[#111111]/20 text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    {loupeEnabled ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                    <span>{loupeEnabled ? 'Detail Loupe On' : 'Inspect Texture'}</span>
                  </button>
                </div>

                {product.turntableFrames && product.turntableFrames.length >= 8 && (
                  <TurntableViewer
                    frames={product.turntableFrames}
                    productName={product.name}
                    filterClass={activeColorFilter}
                  />
                )}

                {product.views.map((view, idx) => {
                  const isLoupeActive = loupeEnabled && loupeState?.idx === idx;
                  return (
                    <motion.figure
                      key={`${product.id}-desk-${view.label}`}
                      ref={(el) => {
                        plateRefs.current[idx] = el as HTMLDivElement | null;
                      }}
                      data-plate-idx={idx}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                      className="group"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setLightboxZoom(1);
                          setLightboxPan({ x: 0, y: 0 });
                          setLightboxIdx(idx);
                        }}
                        onMouseMove={(e) => {
                          if (!loupeEnabled) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                          const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                          setLoupeState({ idx, xPct, yPct });
                        }}
                        onMouseLeave={() => {
                          if (loupeState?.idx === idx) setLoupeState(null);
                        }}
                        aria-label={`Expand ${product.name} — ${view.label}`}
                        className={`relative block aspect-[3/4] w-full overflow-hidden border border-[#111111]/10 bg-[#DDD9D0] text-left ${
                          loupeEnabled ? 'cursor-zoom-in' : ''
                        }`}
                      >
                        <EditorialImage
                          src={view.src}
                          alt={`${product.name} — ${view.label}`}
                          objectPosition={view.objectPosition}
                          scale={view.scale ?? 1}
                          monochrome={view.monochrome}
                          filterClass={activeColorFilter}
                          priority={idx === 0}
                          className="h-full w-full"
                          imgClassName={loupeEnabled ? '' : 'group-hover:scale-[1.02]'}
                        />
                        {isLoupeActive && loupeState && (
                          <div
                            aria-hidden="true"
                            style={{
                              backgroundImage: `url(${view.src})`,
                              backgroundPosition: `${loupeState.xPct}% ${loupeState.yPct}%`,
                              backgroundSize: `${Math.round(210 * (view.scale ?? 1))}%`,
                            }}
                            className={`pointer-events-none absolute inset-0 bg-no-repeat transition-opacity duration-150 ${
                              view.monochrome ? 'grayscale contrast-[1.08]' : ''
                            } ${activeColorFilter ?? ''}`}
                          />
                        )}
                        <span className="pointer-events-none absolute right-4 top-4 flex h-10 w-10 items-center justify-center bg-[#080808]/60 text-[#F2F0EB] opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100">
                          <Maximize2 className="h-4 w-4 stroke-[1.6]" />
                        </span>
                      </button>
                      <figcaption className="mt-3 flex items-center justify-between border-t border-[#111111]/12 pt-2.5 text-[11px] uppercase tracking-[0.16em] text-[#595651]">
                        <span>
                          Plate 0{idx + 1} · {view.label}
                        </span>
                        <span>
                          {activeColor.name} · {product.gsm}
                        </span>
                      </figcaption>
                    </motion.figure>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Sticky Contiguous Purchase Panel */}
          <div className="px-5 py-8 sm:px-0 lg:col-span-5 lg:py-12">
            <div className="lg:sticky lg:top-28">
              {/* Header Identity */}
              <div className="border-b border-[#111111]/15 pb-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] uppercase tracking-[0.18em] text-[#595651]">
                  <span className="font-mono-tabular">{product.sku}</span>
                  <span aria-hidden="true">·</span>
                  <span>{product.collection}</span>
                  {product.editionNote && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{product.editionNote}</span>
                    </>
                  )}
                </div>

                <h1 className="mt-3 font-display text-[clamp(2.5rem,4.6vw,4rem)] font-bold uppercase leading-[0.9] tracking-[-0.01em] text-[#111111] [text-wrap:balance]">
                  {product.name}
                </h1>

                <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[#595651]">
                  {product.subtitle}
                </p>

                <div className="mt-5 flex items-baseline justify-between gap-4">
                  <span className="font-mono-tabular text-2xl font-medium text-[#111111]">
                    {formatInr(product.priceInr)}
                  </span>
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#595651]">
                    Incl. all taxes · India
                  </span>
                </div>
              </div>

              {/* Description */}
              <p className="mt-6 text-sm leading-relaxed text-[#3B3935]">
                {product.description}
              </p>

              {/* Colourway Selection */}
              <div className="mt-7">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em]">
                  <span className="text-[#595651]">Colourway</span>
                  <span className="font-semibold text-[#111111]">{activeColor.name}</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {product.colors.map((color) => {
                    const isSelected = color.id === activeColor.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => setSelectedColorId(color.id)}
                        aria-label={`Select ${color.name} colour`}
                        aria-pressed={isSelected}
                        className={`flex h-10 w-10 items-center justify-center border transition-all duration-200 ${
                          isSelected
                            ? 'border-[#111111] ring-1 ring-[#111111]/25'
                            : 'border-[#111111]/18 hover:border-[#111111]/55'
                        }`}
                      >
                        <span
                          className="h-7 w-7 border border-[#111111]/15"
                          style={{ backgroundColor: color.hex }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size Selection with unavailable sizes disabled */}
              <div className="mt-7">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em]">
                  <span className="text-[#595651]">
                    Size · <span className="font-semibold text-[#111111]">{selectedSize}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide(true)}
                    className="inline-flex items-center gap-1.5 text-[#111111] underline underline-offset-4 transition-opacity hover:opacity-65"
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    <span>Size Guide</span>
                  </button>
                </div>

                <div
                  className={`mt-3 grid gap-2 ${
                    product.sizes.length === 1
                      ? 'grid-cols-2 sm:grid-cols-3'
                      : product.sizes.length <= 4
                        ? 'grid-cols-4'
                        : 'grid-cols-3 sm:grid-cols-6'
                  }`}
                >
                  {product.sizes.map((size) => {
                    const isSelected = size === selectedSize;
                    const stockCount = getVariantStockCount(product, activeColor.id, size);
                    const outOfStock = stockCount !== null && stockCount <= 0;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={outOfStock}
                        onClick={() => !outOfStock && setSelectedSize(size)}
                        aria-pressed={isSelected}
                        aria-label={outOfStock ? `Size ${size} — Out of stock` : `Size ${size}`}
                        className={`relative h-12 border px-2 text-xs font-medium uppercase tracking-[0.08em] transition-colors ${
                          outOfStock
                            ? 'cursor-not-allowed border-[#111111]/15 bg-[#EAE6DE]/75 text-[#6B665F] line-through'
                            : isSelected
                              ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                              : 'border-[#111111]/22 bg-transparent text-[#111111] hover:border-[#111111]'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>

                {activeStock !== null && (
                  <p className="mt-2 font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#595651]">
                    {activeStock === 0
                      ? `${activeColor.name} · ${selectedSize} currently out of stock`
                      : activeStock <= (product.lowStockThreshold ?? 5)
                        ? `Low stock: ${activeStock} left in ${selectedSize}`
                        : `${activeStock} available in ${selectedSize}`}
                  </p>
                )}

                <p className="mt-2.5 text-xs text-[#595651]">
                  Fit note: <span className="text-[#111111]">{product.fit}</span>
                </p>
                {activeMeasurement && sizeChartColumns.length > 0 && (
                  <p className="mt-1.5 font-mono-tabular text-[11px] text-[#595651]">
                    {selectedSize}:{' '}
                    {sizeChartColumns
                      .map(
                        (col) => `${col.label} ${formatMeasurementCm(activeMeasurement[col.key])}`
                      )
                      .join(' · ')}
                  </p>
                )}
              </div>

              {/* Primary Add to Bag + Wishlist Actions */}
              <div className="mt-8 flex gap-3">
                <button
                  type="button"
                  disabled={isVariantOutOfStock}
                  onClick={handleAdd}
                  className="inline-flex h-14 flex-1 items-center justify-center gap-2 bg-[#111111] px-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isVariantOutOfStock ? (
                    <span>Out of Stock</span>
                  ) : justAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <span>
                      Add to Bag — {formatInr(product.priceInr)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                  aria-pressed={isSaved}
                  className={`flex h-14 w-14 shrink-0 items-center justify-center border transition-colors ${
                    isSaved
                      ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                      : 'border-[#111111]/25 text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 stroke-[1.6] ${isSaved ? 'fill-current' : ''}`}
                  />
                </button>
              </div>

              <div className="mt-3 flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[#595651]">
                <span>Free express shipping over {formatInr(freeShippingThreshold)}</span>
                <span>14-day exchanges</span>
              </div>

              {tryOnEligible && (
                <button
                  type="button"
                  onClick={() => setShowTryOn(true)}
                  className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 border border-[#111111] bg-transparent px-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                >
                  <ScanEye className="h-4 w-4 stroke-[1.7]" />
                  <span>
                    {garmentTryOnSupported
                      ? `Virtual Try-On · ${activeColor.name}`
                      : `Fit & Dimension Preview · ${activeColor.name}`}
                  </span>
                </button>
              )}

              {/* Expandable Editorial Information Sections */}
              <div className="mt-9 divide-y divide-[#111111]/15 border-t border-b border-[#111111]/15">
                {[
                  {
                    id: 'fit' as const,
                    title: '01 — Fit & Silhouette',
                    body: (
                      <div className="space-y-2 pb-5 text-sm leading-relaxed text-[#3B3935]">
                        <p className="font-medium text-[#111111]">{product.fit}</p>
                        <p>
                          {product.category === 'footwear'
                            ? `Lasted on a gender-inclusive block across ${product.segment.join(' / ')}. Consult the per-SKU UK insole length table in the Size Guide.`
                            : product.category === 'accessories'
                              ? `Designed for daily unisex carry across ${product.segment.join(' / ')}. Exact exterior dimensions are listed in centimetres in the Size Guide.`
                              : `Engineered for a gender-inclusive block across ${product.segment.join(' / ')}. Take your standard size for the intended silhouette, or compare exact flat-garment measurements in the Size Guide.`}
                        </p>
                        {product.measurementNote && (
                          <p className="text-xs text-[#595651]">{product.measurementNote}</p>
                        )}
                      </div>
                    ),
                  },
                  {
                    id: 'construction' as const,
                    title: '02 — Construction & Textile',
                    body: (
                      <div className="space-y-3 pb-5 text-sm leading-relaxed text-[#3B3935]">
                        <p className="text-[#111111]">
                          <span className="font-mono-tabular font-medium">{product.gsm}</span> —{' '}
                          {product.fabric}
                        </p>
                        <ul className="space-y-1.5 pl-4 text-xs list-disc">
                          {product.details.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    ),
                  },
                  {
                    id: 'care' as const,
                    title: '03 — Material & Care',
                    body: (
                      <div className="space-y-3 pb-5 text-sm leading-relaxed text-[#3B3935]">
                        <p className="text-xs uppercase tracking-[0.14em] text-[#595651]">
                          {product.origin}
                        </p>
                        <ul className="space-y-1.5 pl-4 text-xs list-disc">
                          {product.care.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    ),
                  },
                  {
                    id: 'shipping' as const,
                    title: '04 — Shipping & Returns',
                    body: (
                      <div className="space-y-2 pb-5 text-xs leading-relaxed text-[#3B3935]">
                        <p>
                          Complimentary express air shipping across India on orders above{' '}
                          {formatInr(freeShippingThreshold)}. Dispatched within 48 hours from Jaipur, Rajasthan.
                        </p>
                        <p>
                          Unworn garments with original archive tags may be exchanged or returned
                          within 14 days of delivery.
                        </p>
                      </div>
                    ),
                  },
                ].map((section) => {
                  const isOpen = openAccordion === section.id;
                  return (
                    <div key={section.id}>
                      <button
                        type="button"
                        onClick={() => setOpenAccordion(isOpen ? null : section.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between py-4 text-left text-[11px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-opacity hover:opacity-70"
                      >
                        <span>{section.title}</span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                            className="overflow-hidden"
                          >
                            {section.body}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Complete the Uniform & Product-Level AI Styling — High-Contrast Dark Editorial Section */}
      <section
        aria-labelledby="uniform-pairings-heading"
        className="mt-16 bg-[#080808] pb-20 pt-8 text-[#F2F0EB] md:mt-24 md:pb-28 md:pt-12"
      >
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <ProductAiAssistant
            key={product.id}
            product={product}
            products={allProducts}
            preferences={stylePreferences}
            onSelectProduct={(p) => onNavigateProduct(p)}
          />

          <div className="mt-8 flex flex-col gap-5 border-t border-b border-[#F2F0EB]/14 py-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]">
                Curated Styling
              </span>
              <h2
                id="uniform-pairings-heading"
                className="mt-2 font-display text-[clamp(2.5rem,5.2vw,4.75rem)] font-bold uppercase leading-[0.9] text-[#F2F0EB]"
              >
                Complete the Uniform.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#B6B0A7] sm:text-right">
              Engineered proportions paired to layer seamlessly with the {product.name}.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-9">
            {complementary.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateProduct(item)}
                className={`group flex flex-col text-left ${
                  idx === 0
                    ? 'md:col-span-5'
                    : idx === 1
                      ? 'md:col-span-4 md:mt-14'
                      : 'md:col-span-3'
                }`}
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#161616]">
                  <EditorialImage
                    src={item.primaryImage}
                    alt={item.name}
                    objectPosition={item.primaryObjectPosition}
                    className="h-full w-full"
                    imgClassName="group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                    <EditorialImage
                      src={item.hoverImage}
                      alt={`${item.name} secondary view`}
                      objectPosition={item.hoverObjectPosition}
                      scale={item.hoverScale ?? 1.04}
                      monochrome={item.hoverMonochrome}
                      className="h-full w-full"
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-start justify-between gap-4 border-t border-[#F2F0EB]/14 pt-3.5">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.18em] text-[#B8B2A8]">
                      {item.category} · {item.gsm}
                    </div>
                    <div className="mt-1 text-base font-semibold text-[#F2F0EB] transition-opacity group-hover:opacity-70">
                      {item.name}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="font-mono-tabular text-sm text-[#F2F0EB]">
                      {formatInr(item.priceInr)}
                    </span>
                    <ArrowUpRight className="mt-1 h-3.5 w-3.5 text-[#B6B0A7] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Related Pieces — Horizontal Editorial Rail */}
      <section
        aria-labelledby="related-heading"
        className="border-t border-[#111111]/12 bg-[#EAE6DE] py-20 text-[#111111] md:py-24"
      >
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex items-end justify-between gap-4 border-b border-[#111111]/15 pb-6">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#595651]">
                Archive Index
              </span>
              <h2
                id="related-heading"
                className="mt-1.5 font-display text-[clamp(2rem,4vw,3.5rem)] font-bold uppercase leading-[0.94] text-[#111111]"
              >
                Related Pieces
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollRelatedRail(-1)}
                aria-label="Scroll related pieces left"
                className="flex h-10 w-10 items-center justify-center border border-[#111111]/25 text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRelatedRail(1)}
                aria-label="Scroll related pieces right"
                className="flex h-10 w-10 items-center justify-center border border-[#111111]/25 text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={relatedRailRef}
            className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 md:gap-8"
          >
            {relatedPieces.map((item, idx) => (
              <div
                key={item.id}
                className={`group relative flex w-[72vw] shrink-0 snap-start flex-col text-left sm:w-[44vw] md:w-[310px] lg:w-[340px] ${
                  idx % 2 === 1 ? 'md:mt-8' : ''
                }`}
              >
                {onDismissRecommendation && (
                  <button
                    type="button"
                    onClick={() => onDismissRecommendation(item.id)}
                    aria-label={`Hide ${item.name} from recommendations`}
                    className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center bg-[#080808]/75 text-[#F2F0EB] opacity-0 transition-opacity hover:bg-[#080808] group-hover:opacity-100 focus:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigateProduct(item)}
                  className="flex flex-col text-left"
                >
                  <div className="aspect-[3/4] w-full overflow-hidden bg-[#DDD9D0]">
                    <EditorialImage
                      src={item.primaryImage}
                      alt={item.name}
                      objectPosition={item.primaryObjectPosition}
                      className="h-full w-full"
                      imgClassName="group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="mt-3.5 flex items-baseline justify-between gap-3 border-t border-[#111111]/14 pt-3">
                    <span className="truncate text-sm font-semibold text-[#111111] transition-opacity group-hover:opacity-65">
                      {item.name}
                    </span>
                    <span className="font-mono-tabular shrink-0 text-xs font-medium text-[#111111]">
                      {formatInr(item.priceInr)}
                    </span>
                  </div>
                  <span className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    {item.gsm} · {item.colors.length} {item.colors.length === 1 ? 'tone' : 'tones'}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ProductReviewsSection product={product} />

      {/* Mobile Compact Sticky Bottom Purchase Bar (60px height — well within 15% cap) */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex h-[60px] items-center justify-between gap-3 border-t border-[#F2F0EB]/14 bg-[#080808]/95 px-4 text-[#F2F0EB] backdrop-blur-md lg:hidden">
        <div className="min-w-0">
          <div className="truncate text-[10px] uppercase tracking-[0.14em] text-[#B6B0A7]">
            {activeColor.name} · Size {selectedSize}
          </div>
          <div className="font-mono-tabular text-sm font-medium">
            {formatInr(product.priceInr)}
          </div>
        </div>
        <button
          type="button"
          disabled={isVariantOutOfStock}
          onClick={handleAdd}
          className="h-11 shrink-0 bg-[#F2F0EB] px-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#080808] transition-colors active:bg-[#B6B0A7] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isVariantOutOfStock ? 'Out of Stock' : justAdded ? 'Added' : 'Add to Bag'}
        </button>
      </div>

      {/* Accessible Size Guide Modal */}
      <AnimatePresence>
        {showSizeGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setShowSizeGuide(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/80 p-5 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="VANTA Size Guide"
          >
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl bg-[#F2F0EB] p-6 text-[#111111] md:p-9"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#111111]/15 pb-4">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                    Reference Measurements
                  </span>
                  <h3 className="mt-1 font-display text-3xl font-bold uppercase leading-none">
                    Size Guide
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSizeGuide(false)}
                  aria-label="Close size guide"
                  className="flex h-10 w-10 items-center justify-center text-[#111111] hover:opacity-65"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#595651]">
                {product.measurementNote ||
                  (sizeChartColumns.length > 0
                    ? 'Exact per-SKU measurements in centimetres.'
                    : 'Per-SKU measurements have not been recorded for this piece yet.')}
              </p>

              {product.sizeChart && product.sizeChart.length > 0 && sizeChartColumns.length > 0 ? (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#111111]/20 text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                        <th className="py-2.5 pr-4">Size</th>
                        {sizeChartColumns.map((col, idx) => (
                          <th
                            key={col.key}
                            className={`py-2.5 ${idx < sizeChartColumns.length - 1 ? 'pr-4' : ''}`}
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#111111]/10 font-mono-tabular">
                      {product.sizeChart.map((row) => {
                        const available = product.sizes.includes(row.size);
                        const isSelected = row.size === selectedSize;
                        return (
                          <tr
                            key={row.size}
                            className={
                              !available
                                ? 'bg-[#EAE6DE]/60 text-[#6B665F] line-through'
                                : isSelected
                                  ? 'bg-[#111111]/6 text-[#111111]'
                                  : 'text-[#111111]'
                            }
                          >
                            <td className="py-2.5 pr-4 font-semibold">{row.size}</td>
                            {sizeChartColumns.map((col, idx) => (
                              <td
                                key={col.key}
                                className={`py-2.5 ${idx < sizeChartColumns.length - 1 ? 'pr-4' : ''}`}
                              >
                                {formatMeasurementCm(row[col.key])}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mt-5 border border-[#111111]/14 bg-[#E9E5DD] p-4 text-xs text-[#3B3935]">
                  Per-SKU measurements in centimetres are not yet attached to this record. Fit note:{' '}
                  <span className="font-medium text-[#111111]">{product.fit}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                className="mt-7 h-11 w-full bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB]"
              >
                Close Size Guide
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Editorial Plate Lightbox with Zoom, Pan, Swipe & Thumbnails */}
      <AnimatePresence>
        {lightboxIdx !== null && product.views[lightboxIdx] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setLightboxIdx(null)}
            className="fixed inset-0 z-50 flex flex-col bg-[#080808]/96 p-4 text-[#F2F0EB] backdrop-blur-md md:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={`${product.name} image lightbox`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2F0EB]/14 pb-3 text-[11px] uppercase tracking-[0.2em]"
            >
              <span>
                0{lightboxIdx + 1} / 0{product.views.length} · {product.views[lightboxIdx].label}
              </span>
              <div className="flex items-center gap-2">
                {([1, 1.75, 2.5] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => {
                      setLightboxZoom(level);
                      if (level === 1) setLightboxPan({ x: 0, y: 0 });
                    }}
                    className={`h-9 border px-3 font-mono-tabular text-[10px] transition-colors ${
                      lightboxZoom === level
                        ? 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808]'
                        : 'border-[#F2F0EB]/25 text-[#CFC9BF] hover:border-[#F2F0EB]'
                    }`}
                  >
                    {level}×
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="Close lightbox"
                  className="ml-1 flex h-9 w-9 items-center justify-center border border-[#F2F0EB]/25 text-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              className="relative flex flex-1 items-center justify-center overflow-hidden py-4"
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                if (lightboxZoom > 1) {
                  panDragRef.current = {
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: lightboxPan.x,
                    origY: lightboxPan.y,
                  };
                  e.currentTarget.setPointerCapture(e.pointerId);
                } else {
                  swipeStartXRef.current = e.clientX;
                }
              }}
              onPointerMove={(e) => {
                if (lightboxZoom > 1 && panDragRef.current) {
                  const dx = e.clientX - panDragRef.current.startX;
                  const dy = e.clientY - panDragRef.current.startY;
                  setLightboxPan({
                    x: Math.max(-280, Math.min(280, panDragRef.current.origX + dx)),
                    y: Math.max(-340, Math.min(340, panDragRef.current.origY + dy)),
                  });
                }
              }}
              onPointerUp={(e) => {
                if (lightboxZoom > 1) {
                  panDragRef.current = null;
                } else if (swipeStartXRef.current !== null) {
                  const dx = e.clientX - swipeStartXRef.current;
                  swipeStartXRef.current = null;
                  if (Math.abs(dx) > 55) {
                    setLightboxIdx((i) =>
                      i === null
                        ? 0
                        : dx < 0
                          ? (i + 1) % product.views.length
                          : (i - 1 + product.views.length) % product.views.length
                    );
                  }
                }
              }}
              onPointerCancel={() => {
                panDragRef.current = null;
                swipeStartXRef.current = null;
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setLightboxZoom(1);
                  setLightboxPan({ x: 0, y: 0 });
                  setLightboxIdx((i) =>
                    i === null ? 0 : (i - 1 + product.views.length) % product.views.length
                  );
                }}
                aria-label="Previous image"
                className="absolute left-0 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-[#F2F0EB]/25 bg-[#080808]/70 text-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <div
                className={`h-[68vh] w-full max-w-3xl overflow-hidden touch-none ${
                  lightboxZoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
                }`}
                onDoubleClick={() => {
                  if (lightboxZoom === 1) {
                    setLightboxZoom(1.75);
                  } else {
                    setLightboxZoom(1);
                    setLightboxPan({ x: 0, y: 0 });
                  }
                }}
              >
                <div
                  style={{
                    transform: `translate(${lightboxPan.x}px, ${lightboxPan.y}px) scale(${lightboxZoom})`,
                  }}
                  className="h-full w-full transition-transform duration-150 ease-out"
                >
                  <EditorialImage
                    src={product.views[lightboxIdx].src}
                    alt={`${product.name} — ${product.views[lightboxIdx].label}`}
                    objectPosition={product.views[lightboxIdx].objectPosition}
                    scale={product.views[lightboxIdx].scale ?? 1}
                    monochrome={product.views[lightboxIdx].monochrome}
                    filterClass={activeColorFilter}
                    fit="contain"
                    priority
                    className="h-full w-full bg-transparent"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setLightboxZoom(1);
                  setLightboxPan({ x: 0, y: 0 });
                  setLightboxIdx((i) => (i === null ? 0 : (i + 1) % product.views.length));
                }}
                aria-label="Next image"
                className="absolute right-0 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-[#F2F0EB]/25 bg-[#080808]/70 text-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center gap-3 border-t border-[#F2F0EB]/14 pt-3"
            >
              {product.views.map((v, idx) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => {
                    setLightboxZoom(1);
                    setLightboxPan({ x: 0, y: 0 });
                    setLightboxIdx(idx);
                  }}
                  className={`flex items-center gap-2 border p-1 pr-3 text-[10px] uppercase tracking-[0.14em] transition-colors ${
                    idx === lightboxIdx
                      ? 'border-[#F2F0EB] bg-[#F2F0EB]/15 text-[#F2F0EB]'
                      : 'border-[#F2F0EB]/20 text-[#B6B0A7] hover:border-[#F2F0EB]/60'
                  }`}
                >
                  <img src={v.src} alt="" className="h-9 w-7 object-cover object-top" />
                  <span className="hidden sm:inline">{v.label}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {tryOnEligible && (
        <VirtualTryOnModal
          open={showTryOn}
          product={product}
          initialColorId={activeColor.id}
          onSelectColor={setSelectedColorId}
          onClose={() => setShowTryOn(false)}
        />
      )}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, Heart, SlidersHorizontal, X } from 'lucide-react';
import { AudienceSegment, GarmentSize, Product, ProductCategory } from '../types';
import { formatInr } from '../data/catalog';
import {
  COLOR_FAMILY_OPTIONS,
  CollectionFilterState,
  ColorFamilyFilter,
  DEFAULT_COLLECTION_FILTERS,
  FIT_OPTIONS,
  FitFilter,
  GSM_OPTIONS,
  GsmFilter,
  SORT_OPTIONS,
  SortOption,
  countActiveFilters,
  filterAndSortProducts,
  getColorFamily,
} from '../utils/collectionRouting';
import { getVariantStockCount } from '../utils/recommendations';
import { EditorialImage } from './EditorialImage';

interface CollectionPageProps {
  products: Product[];
  filters: CollectionFilterState;
  wishlistIds: string[];
  onChangeFilters: (next: CollectionFilterState, replace?: boolean) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (product: Product, colorId?: string) => void;
  onQuickAdd: (product: Product, colorId: string, size: GarmentSize) => void;
  onReturnHome: () => void;
}

const CATEGORY_NAV: { value: 'all' | ProductCategory; label: string }[] = [
  { value: 'all', label: 'All Pieces' },
  { value: 'outerwear', label: 'Outerwear' },
  { value: 'hoodies', label: 'Hoodies & Knitwear' },
  { value: 'tees', label: 'Essential Tees' },
  { value: 'trousers', label: 'Trousers & Denim' },
  { value: 'footwear', label: 'Footwear' },
  { value: 'accessories', label: 'Accessories' },
];

type OpenDesktopMenu = 'segment' | 'fit' | 'gsm' | 'color' | 'price' | null;

export function CollectionPage({
  products,
  filters,
  wishlistIds,
  onChangeFilters,
  onToggleWishlist,
  onOpenProduct,
  onQuickAdd,
  onReturnHome,
}: CollectionPageProps) {
  const [openMenu, setOpenMenu] = useState<OpenDesktopMenu>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState<CollectionFilterState>(filters);
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});
  const filterBarRef = useRef<HTMLDivElement>(null);

  const catalogBounds = useMemo(() => {
    const prices = products.map((p) => p.priceInr);
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [products]);

  const results = useMemo(() => filterAndSortProducts(products, filters), [products, filters]);
  const activeCount = countActiveFilters(filters);

  useEffect(() => {
    setDraftFilters(filters);
  }, [filters, mobileDrawerOpen]);

  // Close desktop dropdown when clicking outside
  useEffect(() => {
    if (!openMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onEsc);
    };
  }, [mobileDrawerOpen]);

  const toggleArrayValue = <T extends string>(list: T[], val: T): T[] =>
    list.includes(val) ? list.filter((item) => item !== val) : [...list, val];

  const getProductColor = (product: Product) => {
    const chosenId = selectedColors[product.id];
    if (chosenId) {
      return product.colors.find((c) => c.id === chosenId) ?? product.colors[0];
    }
    if (filters.colors.length > 0) {
      const matched = product.colors.find((c) => filters.colors.includes(getColorFamily(c.name)));
      if (matched) return matched;
    }
    return product.colors[0];
  };

  // Controlled asymmetric editorial placement across 12 columns
  const getEditorialSlotClass = (idx: number, total: number): string => {
    if (total === 1) return 'lg:col-span-6 lg:col-start-4';
    if (total === 2) {
      return idx === 0 ? 'lg:col-span-5 lg:col-start-1' : 'lg:col-span-6 lg:col-start-7 lg:mt-14';
    }
    if (total === 3) {
      return idx === 0
        ? 'lg:col-span-5'
        : idx === 1
          ? 'lg:col-span-4 lg:mt-16'
          : 'lg:col-span-3';
    }
    switch (idx % 7) {
      case 0:
        return 'lg:col-span-6';
      case 1:
        return 'lg:col-span-3 lg:mt-14';
      case 2:
        return 'lg:col-span-3';
      case 3:
        return 'lg:col-span-4';
      case 4:
        return 'lg:col-span-5 lg:mt-12';
      case 5:
        return 'lg:col-span-3';
      default:
        return 'lg:col-span-6 lg:col-start-4 lg:mt-4';
    }
  };

  const getSlotAspect = (idx: number, total: number): string => {
    if (total <= 2) return 'aspect-[3/4]';
    if (idx % 7 === 0 || idx % 7 === 6) return 'aspect-[3/4] lg:aspect-[4/4.6]';
    return 'aspect-[3/4]';
  };

  // Active removable filter tokens
  const activeTokens: { id: string; label: string; remove: () => void }[] = [];
  if (filters.segment !== 'all') {
    activeTokens.push({
      id: `seg-${filters.segment}`,
      label: filters.segment,
      remove: () => onChangeFilters({ ...filters, segment: 'all' }),
    });
  }
  if (filters.category !== 'all') {
    const label = CATEGORY_NAV.find((c) => c.value === filters.category)?.label ?? filters.category;
    activeTokens.push({
      id: `cat-${filters.category}`,
      label,
      remove: () => onChangeFilters({ ...filters, category: 'all' }),
    });
  }
  filters.fits.forEach((fit) => {
    activeTokens.push({
      id: `fit-${fit}`,
      label: `Fit: ${fit}`,
      remove: () => onChangeFilters({ ...filters, fits: filters.fits.filter((f) => f !== fit) }),
    });
  });
  filters.gsms.forEach((gsm) => {
    activeTokens.push({
      id: `gsm-${gsm}`,
      label: `Weight: ${gsm}`,
      remove: () => onChangeFilters({ ...filters, gsms: filters.gsms.filter((g) => g !== gsm) }),
    });
  });
  filters.colors.forEach((color) => {
    const label = COLOR_FAMILY_OPTIONS.find((c) => c.value === color)?.label ?? color;
    activeTokens.push({
      id: `col-${color}`,
      label: `Tone: ${label}`,
      remove: () =>
        onChangeFilters({ ...filters, colors: filters.colors.filter((c) => c !== color) }),
    });
  });
  if (filters.minPrice !== null || filters.maxPrice !== null) {
    const minLabel = filters.minPrice !== null ? formatInr(filters.minPrice) : formatInr(catalogBounds.min);
    const maxLabel = filters.maxPrice !== null ? formatInr(filters.maxPrice) : formatInr(catalogBounds.max);
    activeTokens.push({
      id: 'price-range',
      label: `${minLabel} – ${maxLabel}`,
      remove: () => onChangeFilters({ ...filters, minPrice: null, maxPrice: null }),
    });
  }

  return (
    <div className="min-h-screen bg-[#F2F0EB] text-[#111111]">
      {/* Dark Editorial Masthead Band — integrates seamlessly beneath the fixed Header */}
      <section className="bg-[#080808] pb-12 pt-28 text-[#F2F0EB] md:pb-16 md:pt-36 lg:pb-20">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          {/* Breadcrumb / Return */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F0EB]/12 pb-5 text-[11px] uppercase tracking-[0.2em]">
            <button
              type="button"
              onClick={onReturnHome}
              className="group inline-flex items-center gap-2 text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>Back to Editorial</span>
            </button>
            <span className="text-[#B6B0A7]">Collection 01 / Archive 04</span>
          </div>

          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="font-display text-[clamp(3.25rem,8vw,7rem)] font-bold uppercase leading-[0.86] tracking-[-0.02em] text-[#F2F0EB] [text-wrap:balance]"
              >
                The New Uniform.
              </motion.h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-[#B6B0A7] md:text-base">
                Engineered proportions across heavyweight fleece, bonded shells, and tailored wide-leg silhouettes.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2 lg:items-end">
              <span className="text-[10px] uppercase tracking-[0.22em] text-[#B8B2A8]">
                Matching Archive Pieces
              </span>
              <span className="font-display text-5xl font-bold leading-none tabular-nums text-[#F2F0EB]">
                {String(results.length).padStart(2, '0')}
              </span>
            </div>
          </div>

          {/* Primary Category Navigation Strip */}
          <nav
            aria-label="Collection categories"
            className="no-scrollbar mt-10 flex items-center gap-3 overflow-x-auto border-t-2 border-[#F2F0EB]/20 pt-6 sm:flex-wrap sm:overflow-visible"
          >
            {CATEGORY_NAV.map((item) => {
              const isActive = filters.category === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, category: item.value })}
                  className={`h-11 whitespace-nowrap shrink-0 border-2 px-5 text-xs font-bold uppercase tracking-[0.16em] transition-colors ${
                    isActive
                      ? 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808]'
                      : 'border-[#F2F0EB]/30 bg-[#141414] text-[#DDD9D0] hover:border-[#F2F0EB] hover:text-[#FFFFFF]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Sticky Editorial Filter Bar */}
      <div
        ref={filterBarRef}
        className="sticky top-16 z-30 border-b-2 border-[#111111]/20 bg-[#F2F0EB]/98 backdrop-blur-md md:top-[72px]"
      >
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex flex-wrap items-center gap-3">
              {/* Structured Filter Drawer Trigger (Mobile + Desktop All-Filters View) */}
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  setMobileDrawerOpen(true);
                }}
                className={`inline-flex h-11 items-center gap-2.5 border-2 px-4.5 text-xs font-bold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-colors ${
                  activeCount > 0
                    ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                    : 'border-[#111111]/35 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>All Filters{activeCount > 0 ? ` (${activeCount})` : ''}</span>
              </button>

              {/* Desktop Horizontal Framed Filter Triggers */}
              <div className="hidden items-center gap-2.5 lg:flex">
                {/* Segment Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'segment' ? null : 'segment')}
                    aria-expanded={openMenu === 'segment'}
                    className={`inline-flex h-11 items-center gap-2 border-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] whitespace-nowrap shrink-0 transition-colors ${
                      filters.segment !== 'all' || openMenu === 'segment'
                        ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                        : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    <span>
                      Segment{filters.segment !== 'all' ? `: ${filters.segment}` : ''}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        openMenu === 'segment' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {openMenu === 'segment' && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.16 }}
                        className="absolute left-0 top-full z-40 mt-2 w-64 border-2 border-[#111111] bg-[#FFFFFF] p-3 shadow-2xl"
                      >
                        <p className="px-3 pb-2.5 font-mono-tabular text-xs font-bold uppercase tracking-[0.18em] text-[#111111]">
                          Audience Segment
                        </p>
                        <div className="space-y-1">
                          {(['all', 'men', 'women', 'unisex'] as AudienceSegment[]).map((seg) => {
                            const active = filters.segment === seg;
                            return (
                              <button
                                key={seg}
                                type="button"
                                onClick={() => {
                                  onChangeFilters({ ...filters, segment: seg });
                                  setOpenMenu(null);
                                }}
                                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
                                  active
                                    ? 'bg-[#111111] text-[#F2F0EB]'
                                    : 'text-[#111111] hover:bg-[#F2F0EB]'
                                }`}
                              >
                                <span>{seg === 'all' ? 'All Segments' : seg}</span>
                                {active && <Check className="h-4 w-4 stroke-[2.5]" />}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Fit Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'fit' ? null : 'fit')}
                    aria-expanded={openMenu === 'fit'}
                    className={`inline-flex h-11 items-center gap-2 border-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] whitespace-nowrap shrink-0 transition-colors ${
                      filters.fits.length > 0 || openMenu === 'fit'
                        ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                        : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    <span>Fit{filters.fits.length > 0 ? ` (${filters.fits.length})` : ''}</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        openMenu === 'fit' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {openMenu === 'fit' && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.16 }}
                        className="absolute left-0 top-full z-40 mt-2 w-68 border-2 border-[#111111] bg-[#FFFFFF] p-3 shadow-2xl"
                      >
                        <div className="flex items-center justify-between px-3 pb-2.5">
                          <span className="font-mono-tabular text-xs font-bold uppercase tracking-[0.18em] text-[#111111]">
                            Silhouette Fit
                          </span>
                          {filters.fits.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onChangeFilters({ ...filters, fits: [] })}
                              className="text-xs font-bold uppercase tracking-[0.14em] text-[#111111] underline underline-offset-4"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="space-y-1">
                          {FIT_OPTIONS.map((opt) => {
                            const active = filters.fits.includes(opt.value);
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  onChangeFilters({
                                    ...filters,
                                    fits: toggleArrayValue<FitFilter>(filters.fits, opt.value),
                                  })
                                }
                                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
                                  active
                                    ? 'bg-[#111111] text-[#F2F0EB]'
                                    : 'text-[#111111] hover:bg-[#F2F0EB]'
                                }`}
                              >
                                <span>{opt.label}</span>
                                {active && <Check className="h-4 w-4 stroke-[2.5]" />}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* GSM Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'gsm' ? null : 'gsm')}
                    aria-expanded={openMenu === 'gsm'}
                    className={`inline-flex h-11 items-center gap-2 border-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] whitespace-nowrap shrink-0 transition-colors ${
                      filters.gsms.length > 0 || openMenu === 'gsm'
                        ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                        : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    <span>Weight{filters.gsms.length > 0 ? ` (${filters.gsms.length})` : ''}</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        openMenu === 'gsm' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {openMenu === 'gsm' && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.16 }}
                        className="absolute left-0 top-full z-40 mt-2 w-76 border-2 border-[#111111] bg-[#FFFFFF] p-3 shadow-2xl"
                      >
                        <div className="flex items-center justify-between px-3 pb-2.5">
                          <span className="font-mono-tabular text-xs font-bold uppercase tracking-[0.18em] text-[#111111]">
                            Fabric Weight (GSM)
                          </span>
                          {filters.gsms.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onChangeFilters({ ...filters, gsms: [] })}
                              className="text-xs font-bold uppercase tracking-[0.14em] text-[#111111] underline underline-offset-4"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="space-y-1">
                          {GSM_OPTIONS.map((opt) => {
                            const active = filters.gsms.includes(opt.value);
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  onChangeFilters({
                                    ...filters,
                                    gsms: toggleArrayValue<GsmFilter>(filters.gsms, opt.value),
                                  })
                                }
                                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                                  active
                                    ? 'bg-[#111111] text-[#F2F0EB]'
                                    : 'text-[#111111] hover:bg-[#F2F0EB]'
                                }`}
                              >
                                <span>{opt.label}</span>
                                <span className="flex items-center gap-2 font-mono-tabular text-xs">
                                  <span>{opt.range}</span>
                                  {active && <Check className="h-4 w-4 stroke-[2.5]" />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Colour Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'color' ? null : 'color')}
                    aria-expanded={openMenu === 'color'}
                    className={`inline-flex h-11 items-center gap-2 border-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] whitespace-nowrap shrink-0 transition-colors ${
                      filters.colors.length > 0 || openMenu === 'color'
                        ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                        : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    <span>
                      Colour{filters.colors.length > 0 ? ` (${filters.colors.length})` : ''}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        openMenu === 'color' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {openMenu === 'color' && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.16 }}
                        className="absolute left-0 top-full z-40 mt-2 w-72 border-2 border-[#111111] bg-[#FFFFFF] p-3 shadow-2xl"
                      >
                        <div className="flex items-center justify-between px-3 pb-2.5">
                          <span className="font-mono-tabular text-xs font-bold uppercase tracking-[0.18em] text-[#111111]">
                            Colourway Tones
                          </span>
                          {filters.colors.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onChangeFilters({ ...filters, colors: [] })}
                              className="text-xs font-bold uppercase tracking-[0.14em] text-[#111111] underline underline-offset-4"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="space-y-1">
                          {COLOR_FAMILY_OPTIONS.map((opt) => {
                            const active = filters.colors.includes(opt.value);
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  onChangeFilters({
                                    ...filters,
                                    colors: toggleArrayValue<ColorFamilyFilter>(
                                      filters.colors,
                                      opt.value
                                    ),
                                  })
                                }
                                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
                                  active
                                    ? 'bg-[#111111] text-[#F2F0EB]'
                                    : 'text-[#111111] hover:bg-[#F2F0EB]'
                                }`}
                              >
                                <span className="flex items-center gap-3">
                                  <span
                                    className="h-4 w-4 border-2 border-[#111111]/40"
                                    style={{ backgroundColor: opt.hex }}
                                  />
                                  <span>{opt.label}</span>
                                </span>
                                {active && <Check className="h-4 w-4 stroke-[2.5]" />}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Price INR Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'price' ? null : 'price')}
                    aria-expanded={openMenu === 'price'}
                    className={`inline-flex h-11 items-center gap-2 border-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] whitespace-nowrap shrink-0 transition-colors ${
                      filters.minPrice !== null ||
                      filters.maxPrice !== null ||
                      openMenu === 'price'
                        ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                        : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    <span>Price (INR)</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        openMenu === 'price' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {openMenu === 'price' && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.16 }}
                        className="absolute left-0 top-full z-40 mt-2 w-84 border-2 border-[#111111] bg-[#FFFFFF] p-4 shadow-2xl"
                      >
                        <p className="mb-3 font-mono-tabular text-xs font-bold uppercase tracking-[0.18em] text-[#111111]">
                          Price Range (INR)
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="block">
                            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#111111]">
                              Min (₹)
                            </span>
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={filters.minPrice ?? ''}
                              placeholder={String(catalogBounds.min)}
                              onChange={(e) => {
                                const raw = e.target.value;
                                onChangeFilters({
                                  ...filters,
                                  minPrice: raw === '' ? null : Math.max(0, Number(raw)),
                                });
                              }}
                              className="font-mono-tabular mt-1.5 w-full border-2 border-[#111111]/35 bg-[#F8F7F4] px-3 py-2 text-sm font-bold text-[#111111] placeholder-[#88837C] outline-none focus:border-[#111111]"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#111111]">
                              Max (₹)
                            </span>
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={filters.maxPrice ?? ''}
                              placeholder={String(catalogBounds.max)}
                              onChange={(e) => {
                                const raw = e.target.value;
                                onChangeFilters({
                                  ...filters,
                                  maxPrice: raw === '' ? null : Math.max(0, Number(raw)),
                                });
                              }}
                              className="font-mono-tabular mt-1.5 w-full border-2 border-[#111111]/35 bg-[#F8F7F4] px-3 py-2 text-sm font-bold text-[#111111] placeholder-[#88837C] outline-none focus:border-[#111111]"
                            />
                          </label>
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-[#111111]/12 pt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[#111111]">
                          <span>
                            Range: {formatInr(catalogBounds.min)}–{formatInr(catalogBounds.max)}
                          </span>
                          {(filters.minPrice !== null || filters.maxPrice !== null) && (
                            <button
                              type="button"
                              onClick={() =>
                                onChangeFilters({ ...filters, minPrice: null, maxPrice: null })
                              }
                              className="text-[#111111] underline underline-offset-4"
                            >
                              Reset Price
                            </button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Right Sort Control */}
            <div className="flex items-center gap-3 shrink-0">
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...DEFAULT_COLLECTION_FILTERS })}
                  className="hidden text-xs font-bold uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4 transition-colors hover:opacity-75 xl:inline"
                >
                  Clear All
                </button>
              )}

              <label className="flex h-11 items-center gap-2 border-2 border-[#111111]/30 bg-[#FFFFFF] px-3.5 text-xs uppercase tracking-[0.14em]">
                <span className="hidden font-bold text-[#111111] sm:inline">Sort:</span>
                <select
                  value={filters.sort}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, sort: e.target.value as SortOption })
                  }
                  aria-label="Sort collection products"
                  className="bg-transparent pr-1 text-xs font-bold uppercase tracking-[0.14em] text-[#111111] outline-none"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Active Filter Bar (only visible when filters are active) */}
          {activeTokens.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5 border-t-2 border-[#111111]/15 py-3.5">
              <span className="font-mono-tabular text-xs font-bold uppercase tracking-[0.18em] text-[#111111]">
                Active:
              </span>
              {activeTokens.map((token) => (
                <button
                  key={token.id}
                  type="button"
                  onClick={token.remove}
                  className="inline-flex items-center gap-2 border-2 border-[#111111] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                >
                  <span>{token.label}</span>
                  <X className="h-3.5 w-3.5 stroke-[2.5]" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => onChangeFilters({ ...DEFAULT_COLLECTION_FILTERS })}
                className="ml-2 text-xs font-bold uppercase tracking-[0.18em] text-[#111111] underline underline-offset-4 transition-colors hover:opacity-70"
              >
                Clear All
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Asymmetric Editorial Product Grid */}
      <section className="mx-auto w-full max-w-[1600px] px-4 py-12 sm:px-6 md:px-10 md:py-16 lg:px-12 lg:py-20">
        {results.length === 0 ? (
          <div className="flex flex-col items-center justify-center border-t border-b border-[#111111]/15 py-28 text-center">
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#595651]">
              0 Matching Garments
            </span>
            <h2 className="mt-4 font-display text-4xl font-bold uppercase leading-none text-[#111111] md:text-5xl">
              No pieces match this filter set.
            </h2>
            <p className="mt-3 max-w-md text-sm text-[#595651]">
              Adjust your fabric weight, fit, colourway, or price range to return to the Archive 04 lineup.
            </p>
            <button
              type="button"
              onClick={() => onChangeFilters({ ...DEFAULT_COLLECTION_FILTERS })}
              className="mt-8 h-12 bg-[#111111] px-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 md:gap-x-8 md:gap-y-16 lg:grid-cols-12 lg:gap-x-9 lg:gap-y-20">
            {results.map((product, idx) => {
              const activeColor = getProductColor(product);
              const isSaved = wishlistIds.includes(product.id);
              const secondaryLabel = product.views[1]?.label ?? 'Detail';
              const quickSizes = product.sizes.slice(0, 4);

              return (
                <motion.article
                  key={product.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.5,
                    delay: Math.min(idx * 0.04, 0.24),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`group flex flex-col ${getEditorialSlotClass(idx, results.length)}`}
                >
                  {/* Image Container with Hover Back/Detail Crossfade & Quick-Add */}
                  <div className="relative overflow-hidden border border-[#111111]/10 bg-[#DDD9D0]">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product, activeColor.id)}
                      aria-label={`Explore ${product.name}`}
                      className={`block w-full text-left ${getSlotAspect(idx, results.length)}`}
                    >
                      <EditorialImage
                        src={product.primaryImage}
                        alt={product.name}
                        objectPosition={product.primaryObjectPosition}
                        filterClass={activeColor.filterClass}
                        priority={idx < 3}
                        className="h-full w-full"
                        imgClassName="group-hover:scale-[1.02]"
                      />

                      <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:opacity-100">
                        <EditorialImage
                          src={product.hoverImage}
                          alt={`${product.name} — ${secondaryLabel}`}
                          objectPosition={product.hoverObjectPosition}
                          scale={product.hoverScale ?? 1.04}
                          monochrome={product.hoverMonochrome}
                          filterClass={activeColor.filterClass}
                          className="h-full w-full"
                        />
                      </div>

                      <div className="pointer-events-none absolute left-3 top-3 hidden border border-[#F2F0EB]/22 bg-[#080808]/88 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB] opacity-0 backdrop-blur-xs transition-opacity duration-300 group-hover:opacity-100 sm:block">
                        {secondaryLabel}
                      </div>
                    </button>

                    {/* Wishlist Toggle */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWishlist(product.id);
                      }}
                      aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
                      aria-pressed={isSaved}
                      className={`absolute right-2.5 top-2.5 flex h-10 w-10 items-center justify-center transition-colors active:scale-95 sm:right-3 sm:top-3 ${
                        isSaved
                          ? 'bg-[#111111] text-[#F2F0EB]'
                          : 'bg-[#F2F0EB]/88 text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB]'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 stroke-[1.6] sm:h-4 sm:w-4 ${isSaved ? 'fill-current' : ''}`} />
                    </button>

                    {/* Desktop Quick-Add Size Overlay */}
                    <div className="absolute inset-x-0 bottom-0 hidden translate-y-full bg-[#111111]/95 px-3 py-2.5 text-[#F2F0EB] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0 focus-within:translate-y-0 lg:block">
                      <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#B6B0A7]">
                        <span>Quick Add</span>
                        <span>{activeColor.name}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {quickSizes.map((size) => {
                          const stockCount = getVariantStockCount(product, activeColor.id, size);
                          const outOfStock = stockCount !== null && stockCount <= 0;
                          return (
                            <button
                              key={size}
                              type="button"
                              disabled={outOfStock}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!outOfStock) onQuickAdd(product, activeColor.id, size);
                              }}
                              aria-label={
                                outOfStock
                                  ? `${product.name} size ${size} out of stock`
                                  : `Quick add ${product.name} size ${size}`
                              }
                              className={`h-9 border text-[11px] font-medium uppercase tracking-[0.08em] transition-colors ${
                                outOfStock
                                  ? 'cursor-not-allowed border-[#F2F0EB]/15 bg-[#F2F0EB]/5 text-[#A39D94] line-through'
                                  : 'border-[#F2F0EB]/28 hover:border-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#111111]'
                              }`}
                            >
                              {size}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Swiss Hairline Product Metadata */}
                  <div className="mt-3.5 flex flex-1 flex-col justify-between gap-3 border-t-2 border-[#111111]/18 pt-3.5 sm:mt-4 sm:pt-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#2E2C28]">
                        <span className="font-mono-tabular">{product.sku}</span>
                        <span>{product.gsm}</span>
                      </div>

                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product, activeColor.id)}
                          className="text-left text-sm font-bold leading-snug text-[#080808] transition-opacity hover:opacity-70 sm:text-base"
                        >
                          {product.name}
                        </button>
                        <span className="font-mono-tabular shrink-0 text-xs font-bold text-[#080808] sm:text-sm">
                          {formatInr(product.priceInr)}
                        </span>
                      </div>

                      <p className="hidden text-xs font-medium text-[#2E2C28] sm:block">{product.fabric}</p>
                    </div>

                    {/* Swatches + Explore */}
                    <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-1">
                        {product.colors.map((color) => {
                          const isSelected = activeColor.id === color.id;
                          return (
                            <button
                              key={color.id}
                              type="button"
                              onClick={() =>
                                setSelectedColors((prev) => ({
                                  ...prev,
                                  [product.id]: color.id,
                                }))
                              }
                              aria-label={`Select ${color.name} colour for ${product.name}`}
                              aria-pressed={isSelected}
                              className={`flex h-8 w-8 items-center justify-center border transition-all duration-200 ${
                                isSelected ? 'border-[#111111] ring-1 ring-[#111111]/30' : 'border-transparent hover:border-[#111111]/45'
                              }`}
                            >
                              <span
                                className="h-4 w-4 border border-[#111111]/25"
                                style={{ backgroundColor: color.hex }}
                              />
                            </button>
                          );
                        })}
                        <span className="ml-1 hidden truncate text-[11px] uppercase tracking-[0.14em] text-[#4B4742] md:inline">
                          {activeColor.name}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenProduct(product, activeColor.id)}
                        className="vanta-link-underline group/exp inline-flex w-fit items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#111111] whitespace-nowrap shrink-0"
                      >
                        <span>Explore</span>
                        <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/exp:translate-x-0.5 group-hover/exp:-translate-y-0.5" />
                      </button>
                    </div>

                    {/* Touch Quick-Add for Mobile & Tablet */}
                    <div className="grid grid-cols-4 gap-1.5 lg:hidden">
                      {quickSizes.map((size) => {
                        const stockCount = getVariantStockCount(product, activeColor.id, size);
                        const outOfStock = stockCount !== null && stockCount <= 0;
                        return (
                          <button
                            key={size}
                            type="button"
                            disabled={outOfStock}
                            onClick={() => !outOfStock && onQuickAdd(product, activeColor.id, size)}
                            aria-label={
                              outOfStock
                                ? `${product.name} size ${size} out of stock`
                                : `Quick add ${product.name} size ${size}`
                            }
                            className={`h-10 border text-[11px] font-medium uppercase tracking-[0.06em] transition-colors ${
                              outOfStock
                                ? 'cursor-not-allowed border-[#111111]/15 bg-[#EAE6DE]/75 text-[#6B665F] line-through'
                                : 'border-[#111111]/22 text-[#111111] active:bg-[#111111] active:text-[#F2F0EB]'
                            }`}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}

        {/* Quiet closing line */}
        <div className="mt-20 flex flex-col gap-3 border-t border-[#111111]/14 pt-6 text-[11px] uppercase tracking-[0.18em] text-[#595651] sm:flex-row sm:items-center sm:justify-between">
          <span>
            Displaying {results.length} of {products.length} pieces · Archive 04
          </span>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="vanta-link-underline w-fit text-[#111111] transition-opacity hover:opacity-75"
          >
            Back to Top
          </button>
        </div>
      </section>

      {/* Complete All-Filters Drawer (Desktop & Mobile) */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 z-50 flex justify-end bg-[#080808]/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Filter Collection"
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-[500px] flex-col bg-[#F2F0EB] text-[#111111] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b-2 border-[#111111] px-6 py-5">
                <div>
                  <h2 className="font-display text-3xl font-bold uppercase tracking-[0.04em] text-[#111111]">
                    Filter Archive
                  </h2>
                  <p className="text-xs uppercase tracking-[0.14em] text-[#111111]">
                    Refine by segment, silhouette, weight & price
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close filters"
                  className="flex h-11 w-11 items-center justify-center border-2 border-[#111111] bg-[#FFFFFF] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                >
                  <X className="h-5 w-5 stroke-[2.5]" />
                </button>
              </div>

              <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
                {/* Segment */}
                <div>
                  <h3 className="mb-3 font-mono-tabular text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
                    Audience Segment
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['all', 'men', 'women', 'unisex'] as AudienceSegment[]).map((seg) => {
                      const active = draftFilters.segment === seg;
                      return (
                        <button
                          key={seg}
                          type="button"
                          onClick={() => setDraftFilters((prev) => ({ ...prev, segment: seg }))}
                          className={`h-12 border-2 px-3 text-xs font-bold uppercase tracking-[0.16em] transition-colors ${
                            active
                              ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                              : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                          }`}
                        >
                          {seg === 'all' ? 'All Segments' : seg}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Category */}
                <div>
                  <h3 className="mb-3 font-mono-tabular text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
                    Category
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {CATEGORY_NAV.map((cat) => {
                      const active = draftFilters.category === cat.value;
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() =>
                            setDraftFilters((prev) => ({ ...prev, category: cat.value }))
                          }
                          className={`h-12 border-2 px-3 text-xs font-bold uppercase tracking-[0.14em] transition-colors ${
                            active
                              ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                              : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fit */}
                <div>
                  <h3 className="mb-3 font-mono-tabular text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
                    Silhouette Fit
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {FIT_OPTIONS.map((opt) => {
                      const active = draftFilters.fits.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              fits: toggleArrayValue<FitFilter>(prev.fits, opt.value),
                            }))
                          }
                          className={`h-12 border-2 px-2 text-xs font-bold uppercase tracking-[0.14em] transition-colors ${
                            active
                              ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                              : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* GSM */}
                <div>
                  <h3 className="mb-3 font-mono-tabular text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
                    Fabric Weight (GSM)
                  </h3>
                  <div className="space-y-2.5">
                    {GSM_OPTIONS.map((opt) => {
                      const active = draftFilters.gsms.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              gsms: toggleArrayValue<GsmFilter>(prev.gsms, opt.value),
                            }))
                          }
                          className={`flex h-13 w-full items-center justify-between border-2 px-4 text-xs font-bold uppercase tracking-[0.15em] transition-colors ${
                            active
                              ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                              : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="font-mono-tabular text-xs">
                            {opt.range}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Colour */}
                <div>
                  <h3 className="mb-3 font-mono-tabular text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
                    Colourway Tones
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {COLOR_FAMILY_OPTIONS.map((opt) => {
                      const active = draftFilters.colors.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              colors: toggleArrayValue<ColorFamilyFilter>(prev.colors, opt.value),
                            }))
                          }
                          className={`flex h-12 items-center gap-3 border-2 px-3.5 text-xs font-bold uppercase tracking-[0.14em] transition-colors ${
                            active
                              ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                              : 'border-[#111111]/30 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                          }`}
                        >
                          <span
                            className="h-4 w-4 shrink-0 border-2 border-[#111111]/40"
                            style={{ backgroundColor: opt.hex }}
                          />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Price */}
                <div>
                  <h3 className="mb-3 font-mono-tabular text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
                    Price Range (INR)
                  </h3>
                  <div className="grid grid-cols-2 gap-3.5">
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#111111]">
                        Min (₹)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={draftFilters.minPrice ?? ''}
                        placeholder={String(catalogBounds.min)}
                        onChange={(e) =>
                          setDraftFilters((prev) => ({
                            ...prev,
                            minPrice:
                              e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="font-mono-tabular mt-1.5 w-full border-2 border-[#111111]/35 bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-bold text-[#111111] outline-none focus:border-[#111111]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#111111]">
                        Max (₹)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={draftFilters.maxPrice ?? ''}
                        placeholder={String(catalogBounds.max)}
                        onChange={(e) =>
                          setDraftFilters((prev) => ({
                            ...prev,
                            maxPrice:
                              e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="font-mono-tabular mt-1.5 w-full border-2 border-[#111111]/35 bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-bold text-[#111111] outline-none focus:border-[#111111]"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t-2 border-[#111111] bg-[#EAE6DE] px-6 py-5">
                <button
                  type="button"
                  onClick={() => {
                    setDraftFilters({ ...DEFAULT_COLLECTION_FILTERS });
                    onChangeFilters({ ...DEFAULT_COLLECTION_FILTERS });
                    setMobileDrawerOpen(false);
                  }}
                  className="h-13 border-2 border-[#111111] bg-[#FFFFFF] text-xs font-bold uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                >
                  Reset All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilters(draftFilters);
                    setMobileDrawerOpen(false);
                  }}
                  className="h-13 border-2 border-[#111111] bg-[#111111] text-xs font-bold uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#282826]"
                >
                  Apply ({filterAndSortProducts(products, draftFilters).length})
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

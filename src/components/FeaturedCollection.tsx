import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Heart } from 'lucide-react';
import { AudienceSegment, Product, ProductCategory } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';

interface FeaturedCollectionProps {
  products: Product[];
  activeSegment: AudienceSegment;
  onSegmentChange: (segment: AudienceSegment) => void;
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (product: Product, colorId?: string) => void;
  onOpenArchive: (segment?: AudienceSegment) => void;
}

const CATEGORY_TABS: { value: 'all' | ProductCategory; label: string }[] = [
  { value: 'all', label: 'All Pieces' },
  { value: 'outerwear', label: 'Outerwear' },
  { value: 'hoodies', label: 'Hoodies' },
  { value: 'tees', label: 'Essential Tees' },
  { value: 'trousers', label: 'Trousers' },
];

export function FeaturedCollection({
  products,
  activeSegment,
  onSegmentChange,
  wishlistIds,
  onToggleWishlist,
  onOpenProduct,
  onOpenArchive,
}: FeaturedCollectionProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | ProductCategory>('all');
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});

  const featuredBase = products.filter((p) => p.isFeatured);
  const filtered = featuredBase.filter((product) => {
    const matchCategory = activeCategory === 'all' || product.category === activeCategory;
    const matchSegment = activeSegment === 'all' || product.segment.includes(activeSegment);
    return matchCategory && matchSegment;
  });

  const getActiveColor = (product: Product) => {
    const chosenId = selectedColors[product.id];
    return product.colors.find((c) => c.id === chosenId) ?? product.colors[0];
  };

  // Asymmetric layout classes for the 4 hero editorial positions
  const getEditorialSlotClass = (idx: number, total: number): string => {
    if (total === 1) return 'md:col-span-8 md:col-start-3';
    if (total === 2) {
      return idx === 0
        ? 'md:col-span-6'
        : 'md:col-span-5 md:col-start-8 md:mt-20';
    }
    if (total === 3) {
      return idx === 0
        ? 'md:col-span-6'
        : idx === 1
          ? 'md:col-span-5 md:col-start-8 md:mt-16'
          : 'md:col-span-7 md:col-start-3 md:mt-10';
    }
    // Signature 4-piece asymmetric magazine spread
    switch (idx) {
      case 0:
        return 'lg:col-span-7';
      case 1:
        return 'lg:col-span-4 lg:col-start-9 lg:mt-28';
      case 2:
        return 'lg:col-span-4 lg:col-start-1 lg:mt-8';
      default:
        return 'lg:col-span-6 lg:col-start-7 lg:-mt-16';
    }
  };

  const getAspectClass = (idx: number, total: number): string => {
    if (total < 4) return 'aspect-[3/4]';
    switch (idx) {
      case 0:
        return 'aspect-[3/4]';
      case 1:
        return 'aspect-[3/4]';
      case 2:
        return 'aspect-[3/4]';
      default:
        return 'aspect-[3/4]';
    }
  };

  return (
    <section
      id="uniform"
      aria-labelledby="featured-heading"
      className="relative bg-[#F2F0EB] py-20 text-[#111111] md:py-28 lg:py-36"
    >
      <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
        {/* Section Editorial Header */}
        <div className="flex flex-col gap-8 border-b border-[#111111]/15 pb-8 lg:flex-row lg:items-end lg:justify-between lg:pb-10">
          <div className="max-w-2xl">
            <div className="mb-3 flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#595651]">
              <span>Collection 01</span>
              <span aria-hidden="true">·</span>
              <span>Archive 04</span>
              {activeSegment !== 'all' && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onSegmentChange('all')}
                    className="underline underline-offset-4 transition-colors hover:text-[#111111]"
                  >
                    Showing {activeSegment} (Clear)
                  </button>
                </>
              )}
            </div>
            <h2
              id="featured-heading"
              className="font-display text-[clamp(3rem,6.4vw,5.75rem)] font-bold uppercase leading-[0.9] tracking-[-0.015em] text-[#111111] [text-wrap:balance]"
            >
              The New Uniform.
            </h2>
          </div>

          <div className="flex flex-col items-start gap-5 lg:items-end">
            <p className="max-w-sm text-sm leading-relaxed text-[#595651] lg:text-right">
              Engineered proportions across heavyweight fleece, bonded shells, and tailored wide-leg silhouettes.
            </p>
            {/* Minimal underline category filters */}
            <div
              className="flex flex-wrap items-center gap-x-5 gap-y-2"
              role="tablist"
              aria-label="Filter featured pieces by category"
            >
              {CATEGORY_TABS.map((tab) => {
                const isActive = activeCategory === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(tab.value)}
                    className={`relative py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-colors ${
                      isActive ? 'text-[#111111]' : 'text-[#595651] hover:text-[#111111]'
                    }`}
                  >
                    {tab.label}
                    {isActive && (
                      <motion.span
                        layoutId="featured-tab-underline"
                        className="absolute bottom-0 left-0 h-[1.5px] w-full bg-[#111111]"
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Asymmetric Editorial Showcase */}
        {filtered.length === 0 ? (
          <div className="py-24 text-center">
            <p className="font-display text-3xl uppercase tracking-[0.04em] text-[#111111]">
              No pieces in this combination.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('all');
                onSegmentChange('all');
              }}
              className="mt-6 border border-[#111111] px-6 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-16 md:grid-cols-12 md:mt-16 lg:gap-x-10 lg:gap-y-20">
            {filtered.map((product, idx) => {
              const activeColor = getActiveColor(product);
              const isSaved = wishlistIds.includes(product.id);
              const secondaryLabel = product.views[1]?.label ?? 'Detail View';

              return (
                <motion.article
                  key={product.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{
                    duration: 0.65,
                    delay: idx * 0.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`group flex flex-col md:col-span-6 ${getEditorialSlotClass(
                    idx,
                    filtered.length
                  )}`}
                >
                  {/* Visual Plate */}
                  <div className="relative overflow-hidden bg-[#DDD9D0]">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product, activeColor.id)}
                      className={`block w-full text-left ${getAspectClass(
                        idx,
                        filtered.length
                      )}`}
                      aria-label={`Explore ${product.name}`}
                    >
                      {/* Primary front image */}
                      <EditorialImage
                        src={product.primaryImage}
                        alt={product.name}
                        objectPosition={product.primaryObjectPosition}
                        filterClass={activeColor.filterClass}
                        className="h-full w-full"
                        imgClassName="group-hover:scale-[1.02]"
                      />

                      {/* Secondary back / macro detail image reveal */}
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

                      {/* Subtle top-left secondary view indicator on hover */}
                      <div className="pointer-events-none absolute left-4 top-4 text-[10px] font-medium uppercase tracking-[0.2em] text-[#F2F0EB] opacity-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)] transition-opacity duration-300 group-hover:opacity-100">
                        {secondaryLabel}
                      </div>

                      {/* Bottom hover prompt bar */}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#080808]/78 via-[#080808]/25 to-transparent px-5 pb-4 pt-12 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                        <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#F2F0EB]">
                          Inspect Silhouette
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-[#F2F0EB]" />
                      </div>
                    </button>

                    {/* Minimal wishlist toggle icon */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWishlist(product.id);
                      }}
                      aria-label={
                        isSaved
                          ? `Remove ${product.name} from wishlist`
                          : `Save ${product.name} to wishlist`
                      }
                      aria-pressed={isSaved}
                      className={`absolute right-3.5 top-3.5 flex h-10 w-10 items-center justify-center transition-all duration-200 active:scale-95 ${
                        isSaved
                          ? 'bg-[#111111] text-[#F2F0EB]'
                          : 'bg-[#F2F0EB]/88 text-[#111111] opacity-100 hover:bg-[#111111] hover:text-[#F2F0EB] lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 stroke-[1.6] transition-transform duration-200 ${isSaved ? 'scale-105 fill-current' : ''}`}
                      />
                    </button>
                  </div>

                  {/* Unboxed Editorial Metadata Footer */}
                  <div className="mt-4 flex flex-col gap-3 border-t border-[#111111]/14 pt-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] uppercase tracking-[0.16em] text-[#595651]">
                          <span className="font-mono-tabular">{product.index}</span>
                          <span aria-hidden="true">/</span>
                          <span>{product.gsm}</span>
                          {product.editionNote && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{product.editionNote}</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product, activeColor.id)}
                          className="text-left text-base font-semibold tracking-[-0.01em] text-[#111111] transition-opacity hover:opacity-65 md:text-[17px]"
                        >
                          {product.name}
                        </button>
                        <p className="mt-0.5 text-xs text-[#595651]">{product.subtitle}</p>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="font-mono-tabular text-sm font-medium text-[#111111]">
                          {formatInr(product.priceInr)}
                        </div>
                      </div>
                    </div>

                    {/* Touch-friendly Color Swatches + Explore link */}
                    <div className="flex items-center justify-between gap-4 pt-1">
                      <div className="flex items-center gap-1.5">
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
                              className={`flex h-7 w-7 items-center justify-center border transition-colors ${
                                isSelected
                                  ? 'border-[#111111]'
                                  : 'border-transparent hover:border-[#111111]/40'
                              }`}
                            >
                              <span
                                className="block h-3.5 w-3.5 border border-[#111111]/15"
                                style={{ backgroundColor: color.hex }}
                              />
                            </button>
                          );
                        })}
                        <span className="ml-1.5 text-[11px] uppercase tracking-[0.14em] text-[#595651]">
                          {activeColor.name}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenProduct(product, activeColor.id)}
                        className="group/link inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111] whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
                      >
                        <span>Explore</span>
                        <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}

        {/* Quiet bottom link into full archive */}
        <div className="mt-16 flex items-center justify-between border-t border-[#111111]/14 pt-6 md:mt-24">
          <span className="text-[11px] uppercase tracking-[0.2em] text-[#595651]">
            Showing {filtered.length} curated uniform {filtered.length === 1 ? 'study' : 'studies'}
          </span>
          <button
            type="button"
            onClick={() => onOpenArchive(activeSegment)}
            className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111111] underline underline-offset-4 transition-opacity hover:opacity-65"
          >
            <span>Browse Full Archive</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}

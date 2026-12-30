import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Heart } from 'lucide-react';
import { GarmentSize, Product } from '../types';
import { formatInr } from '../data/catalog';
import { getVariantStockCount } from '../utils/recommendations';
import { EditorialImage } from './EditorialImage';

interface NewArrivalsSectionProps {
  products: Product[];
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (product: Product, colorId?: string) => void;
  onQuickAdd: (product: Product, size: GarmentSize, colorId?: string) => void;
  onViewAll: () => void;
}

export function NewArrivalsSection({
  products,
  wishlistIds,
  onToggleWishlist,
  onOpenProduct,
  onQuickAdd,
  onViewAll,
}: NewArrivalsSectionProps) {
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});
  // Prioritize newly released Archive expansion silhouettes while preserving seasonal new arrivals
  const allNew = products.filter((p) => p.isNewArrival);
  const newArrivals = [...allNew].sort((a, b) => Number(b.index) - Number(a.index)).slice(0, 8);

  const getActiveColor = (product: Product) => {
    const chosenId = selectedColors[product.id];
    return product.colors.find((c) => c.id === chosenId) ?? product.colors[0];
  };

  return (
    <section
      id="new-arrivals"
      aria-labelledby="arrivals-heading"
      className="bg-[#F2F0EB] py-20 text-[#111111] md:py-28 lg:py-32"
    >
      <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
        {/* Clean Minimal Index Header */}
        <div className="flex flex-col gap-5 border-t border-[#111111] pt-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#4B4742]">
              Seasonal Release · Drop 04
            </span>
            <h2
              id="arrivals-heading"
              className="mt-2 font-display text-[clamp(2.5rem,5vw,4.5rem)] font-bold uppercase leading-[0.92] tracking-[-0.015em] text-[#111111]"
            >
              New Arrivals
            </h2>
          </div>

          <button
            type="button"
            onClick={onViewAll}
            className="vanta-link-underline group inline-flex w-fit items-center gap-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111111] whitespace-nowrap shrink-0 transition-opacity hover:opacity-75"
          >
            <span>View All</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>

        {/* Refined Editorial Ruled Column Grid with genuine 3:4 portrait proportions */}
        <div className="mt-10 grid grid-cols-1 divide-y divide-[#111111]/15 border-b border-t border-[#111111]/15 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          {newArrivals.map((product, idx) => {
            const isSaved = wishlistIds.includes(product.id);
            const activeColor = getActiveColor(product);
            const quickSizes = product.sizes.slice(0, 4);
            const secondaryLabel = product.views[1]?.label ?? 'Detail';

            return (
              <motion.article
                key={product.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.55,
                  delay: idx * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`group flex flex-col py-8 transition-colors duration-300 hover:bg-[#EAE6DE]/65 sm:px-5 lg:py-9 ${
                  idx % 2 === 1 ? 'sm:border-l sm:border-[#111111]/15' : 'sm:pl-0'
                } ${
                  idx % 4 !== 0 ? 'lg:border-l lg:border-[#111111]/15 lg:pl-6' : 'lg:border-l-0 lg:pl-0'
                } ${idx % 4 === 3 ? 'lg:pr-0' : 'lg:pr-6'} ${
                  idx >= 2 ? 'sm:border-t sm:border-[#111111]/15' : ''
                } ${idx < 4 ? 'lg:border-t-0' : 'lg:border-t lg:border-[#111111]/15'}`}
              >
                {/* Top SKU index row */}
                <div className="mb-4 flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-[#4B4742]">
                  <span className="font-mono-tabular">{product.sku}</span>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
                    aria-pressed={isSaved}
                    className="flex h-10 w-10 items-center justify-center text-[#111111] transition-transform duration-200 hover:opacity-65 active:scale-90"
                  >
                    <Heart
                      className={`h-3.5 w-3.5 stroke-[1.6] ${isSaved ? 'fill-current' : ''}`}
                    />
                  </button>
                </div>

                {/* Portrait Plate matching 3:4 aspect ratio + secondary hover reveal */}
                <div className="relative aspect-[3/4] w-full overflow-hidden border border-[#111111]/10 bg-[#DDD9D0]">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product, activeColor.id)}
                    className="block h-full w-full text-left"
                    aria-label={`View details for ${product.name}`}
                  >
                    <EditorialImage
                      src={product.primaryImage}
                      alt={product.name}
                      objectPosition={product.primaryObjectPosition}
                      filterClass={activeColor.filterClass}
                      className="h-full w-full"
                      imgClassName="group-hover:scale-[1.03]"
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
                  </button>

                  {/* Desktop Hover Quick-Add Size Overlay Strip */}
                  <div className="absolute inset-x-0 bottom-0 hidden translate-y-full bg-[#111111]/95 px-3 py-2.5 text-[#F2F0EB] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0 focus-within:translate-y-0 lg:block">
                    <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#B6B0A7]">
                      <span>Quick Add Size</span>
                      <span>{secondaryLabel}</span>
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
                              if (!outOfStock) onQuickAdd(product, size, activeColor.id);
                            }}
                            aria-label={
                              outOfStock
                                ? `${product.name} size ${size} out of stock`
                                : `Quick add ${product.name} size ${size}`
                            }
                            className={`h-9 border text-[11px] font-medium uppercase tracking-[0.1em] transition-colors ${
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

                {/* Product Metadata Hierarchy */}
                <div className="mt-5 flex flex-1 flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.18em] text-[#4B4742]">
                      <span>{product.category}</span>
                      <span>{product.gsm}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product, activeColor.id)}
                      className="text-left text-[15px] font-semibold leading-snug tracking-[-0.01em] text-[#111111] transition-opacity hover:opacity-65 md:text-base"
                    >
                      {product.name}
                    </button>
                    {/* Interactive colourway swatches */}
                    <div className="flex flex-wrap items-center gap-1 pt-1">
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
                            aria-label={`Preview ${color.name} tone for ${product.name}`}
                            aria-pressed={isSelected}
                            className={`flex h-8 w-8 items-center justify-center border transition-all duration-200 ${
                              isSelected
                                ? 'border-[#111111] ring-1 ring-[#111111]/25'
                                : 'border-transparent hover:border-[#111111]/45'
                            }`}
                          >
                            <span
                              className="block h-4 w-4 border border-[#111111]/25"
                              style={{ backgroundColor: color.hex }}
                            />
                          </button>
                        );
                      })}
                      <span className="ml-1 text-[11px] uppercase tracking-[0.12em] text-[#4B4742]">
                        {activeColor.name}
                      </span>
                    </div>
                  </div>

                  {/* Mobile / Tablet touch-accessible Quick Add row */}
                  <div className="grid grid-cols-4 gap-1.5 lg:hidden">
                    {quickSizes.map((size) => {
                      const stockCount = getVariantStockCount(product, activeColor.id, size);
                      const outOfStock = stockCount !== null && stockCount <= 0;
                      return (
                        <button
                          key={size}
                          type="button"
                          disabled={outOfStock}
                          onClick={() => !outOfStock && onQuickAdd(product, size, activeColor.id)}
                          aria-label={
                            outOfStock
                              ? `${product.name} size ${size} out of stock`
                              : `Quick add ${product.name} size ${size}`
                          }
                          className={`h-10 border text-[11px] font-medium uppercase tracking-[0.08em] transition-colors ${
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

                  <div className="flex items-center justify-between border-t border-[#111111]/14 pt-3">
                    <span className="font-mono-tabular text-sm font-medium text-[#111111]">
                      {formatInr(product.priceInr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product, activeColor.id)}
                      className="vanta-link-underline group/details inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#111111] whitespace-nowrap shrink-0"
                    >
                      <span>Details</span>
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/details:translate-x-0.5 group-hover/details:-translate-y-0.5" />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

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
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: GarmentSize) => void;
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
  // Prioritize distinct silhouettes across Outerwear, Hoodie, Tee, and Cropped Jacket
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);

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
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#595651]">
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
            className="group inline-flex w-fit items-center gap-2 border-b border-[#111111] pb-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111111] whitespace-nowrap shrink-0 transition-opacity hover:opacity-65"
          >
            <span>View All</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>

        {/* Refined Editorial Ruled Column Grid with genuine 3:4 portrait proportions */}
        <div className="mt-10 grid grid-cols-1 divide-y divide-[#111111]/15 border-b border-t border-[#111111]/15 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          {newArrivals.map((product, idx) => {
            const isSaved = wishlistIds.includes(product.id);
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
                className={`group flex flex-col py-8 transition-colors duration-300 hover:bg-[#ECE8E0]/60 sm:px-5 lg:py-9 ${
                  idx % 2 === 1 ? 'sm:border-l sm:border-[#111111]/15' : 'sm:pl-0'
                } ${
                  idx > 0 ? 'lg:border-l lg:border-[#111111]/15 lg:pl-6' : 'lg:pl-0'
                } ${idx === newArrivals.length - 1 ? 'lg:pr-0' : 'lg:pr-6'} ${
                  idx >= 2 ? 'sm:border-t sm:border-[#111111]/15 lg:border-t-0' : ''
                }`}
              >
                {/* Top SKU index row */}
                <div className="mb-4 flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-[#595651]">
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
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#DDD9D0]">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product)}
                    className="block h-full w-full text-left"
                    aria-label={`View details for ${product.name}`}
                  >
                    <EditorialImage
                      src={product.primaryImage}
                      alt={product.name}
                      objectPosition={product.primaryObjectPosition}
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
                        const stockCount = getVariantStockCount(product, product.colors[0].id, size);
                        const outOfStock = stockCount !== null && stockCount <= 0;
                        return (
                          <button
                            key={size}
                            type="button"
                            disabled={outOfStock}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!outOfStock) onQuickAdd(product, size);
                            }}
                            aria-label={
                              outOfStock
                                ? `${product.name} size ${size} out of stock`
                                : `Quick add ${product.name} size ${size}`
                            }
                            className={`h-8 border text-[11px] font-medium uppercase tracking-[0.1em] transition-colors ${
                              outOfStock
                                ? 'cursor-not-allowed border-[#F2F0EB]/10 text-[#898989] line-through'
                                : 'border-[#F2F0EB]/22 hover:border-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#111111]'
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
                    <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                      <span>{product.category}</span>
                      <span>{product.gsm}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="text-left text-[15px] font-semibold leading-snug tracking-[-0.01em] text-[#111111] transition-opacity hover:opacity-65 md:text-base"
                    >
                      {product.name}
                    </button>
                    {/* Quiet colour swatch dots indicator */}
                    <div className="flex items-center gap-1.5 pt-1">
                      {product.colors.map((color) => (
                        <span
                          key={color.id}
                          title={color.name}
                          className="h-2.5 w-2.5 border border-[#111111]/20"
                          style={{ backgroundColor: color.hex }}
                        />
                      ))}
                      <span className="ml-1 text-[11px] text-[#595651]">
                        {product.colors.length} {product.colors.length === 1 ? 'tone' : 'tones'}
                      </span>
                    </div>
                  </div>

                  {/* Mobile / Tablet touch-accessible Quick Add row */}
                  <div className="grid grid-cols-4 gap-1.5 lg:hidden">
                    {quickSizes.map((size) => {
                      const stockCount = getVariantStockCount(product, product.colors[0].id, size);
                      const outOfStock = stockCount !== null && stockCount <= 0;
                      return (
                        <button
                          key={size}
                          type="button"
                          disabled={outOfStock}
                          onClick={() => !outOfStock && onQuickAdd(product, size)}
                          aria-label={
                            outOfStock
                              ? `${product.name} size ${size} out of stock`
                              : `Quick add ${product.name} size ${size}`
                          }
                          className={`h-10 border text-[11px] font-medium uppercase tracking-[0.08em] transition-colors ${
                            outOfStock
                              ? 'cursor-not-allowed border-[#111111]/12 text-[#898989] line-through'
                              : 'border-[#111111]/20 text-[#111111] active:bg-[#111111] active:text-[#F2F0EB]'
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#111111]/12 pt-3">
                    <span className="font-mono-tabular text-sm font-medium text-[#111111]">
                      {formatInr(product.priceInr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] whitespace-nowrap shrink-0 transition-opacity hover:opacity-60"
                    >
                      <span>Details</span>
                      <ArrowUpRight className="h-3 w-3" />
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

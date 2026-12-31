import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Check, ChevronDown, Heart, Ruler, X } from 'lucide-react';
import { GarmentSize, Product } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';
import { formatMeasurementCm, getActiveSizeChartColumns } from '../utils/sizeChart';
import { getVariantStockCount } from '../utils/recommendations';

interface ProductDetailModalProps {
  product: Product | null;
  initialColorId?: string;
  isSaved: boolean;
  onClose: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToBag: (product: Product, colorId: string, size: GarmentSize) => void;
  onOpenFullPage?: (product: Product, colorId: string) => void;
}

export function ProductDetailModal({
  product,
  initialColorId,
  isSaved,
  onClose,
  onToggleWishlist,
  onAddToBag,
  onOpenFullPage,
}: ProductDetailModalProps) {
  const [selectedColorId, setSelectedColorId] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<GarmentSize>('M');
  const [activeViewIdx, setActiveViewIdx] = useState(0);
  const [showFitGuide, setShowFitGuide] = useState(false);
  const [openSection, setOpenSection] = useState<'details' | 'care' | 'shipping' | null>('details');
  const [justAdded, setJustAdded] = useState(false);
  const addTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!product) return;
    const colorId = initialColorId ?? product.colors[0].id;
    const firstAvailableSize =
      product.sizes.find((sz) => {
        const count = getVariantStockCount(product, colorId, sz);
        return count === null || count > 0;
      }) ?? (product.sizes.includes('M') ? 'M' : product.sizes[0]);
    setSelectedColorId(colorId);
    setSelectedSize(firstAvailableSize);
    setActiveViewIdx(0);
    setShowFitGuide(false);
    setJustAdded(false);
  }, [product, initialColorId]);

  useEffect(() => {
    return () => {
      if (addTimerRef.current !== null) window.clearTimeout(addTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  const activeColor = product
    ? product.colors.find((c) => c.id === selectedColorId) ?? product.colors[0]
    : null;
  const activeView = product ? product.views[activeViewIdx] ?? product.views[0] : null;
  const sizeChartColumns = getActiveSizeChartColumns(product?.sizeChart);
  const activeStock =
    product && activeColor ? getVariantStockCount(product, activeColor.id, selectedSize) : null;
  const isVariantOutOfStock = activeStock !== null && activeStock <= 0;

  useEffect(() => {
    if (!product || !activeColor) return;
    const current = getVariantStockCount(product, activeColor.id, selectedSize);
    if (current !== null && current <= 0) {
      const nextAvailable = product.sizes.find((sz) => {
        const count = getVariantStockCount(product, activeColor.id, sz);
        return count === null || count > 0;
      });
      if (nextAvailable && nextAvailable !== selectedSize) {
        setSelectedSize(nextAvailable);
      }
    }
  }, [product, activeColor, selectedSize]);

  const handleAdd = () => {
    if (!product || !activeColor || isVariantOutOfStock) return;
    onAddToBag(product, activeColor.id, selectedSize);
    setJustAdded(true);
    if (addTimerRef.current !== null) window.clearTimeout(addTimerRef.current);
    addTimerRef.current = window.setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <AnimatePresence>
      {product && activeColor && activeView && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#080808]/80 backdrop-blur-sm md:items-center md:p-6"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
        >
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[94vh] w-full max-w-[1160px] flex-col overflow-hidden bg-[#F2F0EB] text-[#111111] md:grid md:h-[86vh] md:grid-cols-12"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product view"
              className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center bg-[#F2F0EB]/90 text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
            >
              <X className="h-4 w-4 stroke-[1.7]" />
            </button>

            {/* Left Column: Editorial Image Gallery */}
            <div className="relative flex flex-col bg-[#DDD9D0] md:col-span-7 md:h-full md:overflow-hidden">
              <div className="relative aspect-[3/4] w-full overflow-hidden md:aspect-auto md:flex-1">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${product.id}-${activeView.label}-${activeColor.id}`}
                    initial={{ opacity: 0.45 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0.45 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full w-full"
                  >
                    <EditorialImage
                      src={activeView.src}
                      alt={`${product.name} — ${activeView.label}`}
                      objectPosition={activeView.objectPosition}
                      scale={activeView.scale ?? 1}
                      monochrome={activeView.monochrome}
                      filterClass={activeColor.filterClass}
                      priority
                      className="h-full w-full"
                    />
                  </motion.div>
                </AnimatePresence>
                <div className="pointer-events-none absolute left-4 top-4 border border-[#F2F0EB]/22 bg-[#080808]/88 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB]">
                  {activeView.label}
                </div>
              </div>

              {/* View crop thumbnails */}
              <div className="grid grid-cols-3 border-t border-[#111111]/12 bg-[#EAE6DE]">
                {product.views.map((view, idx) => {
                  const isActive = idx === activeViewIdx;
                  return (
                    <button
                      key={view.label}
                      type="button"
                      onClick={() => setActiveViewIdx(idx)}
                      className={`border-r border-[#111111]/12 px-3 py-3 text-left text-[10px] uppercase tracking-[0.16em] transition-colors last:border-r-0 ${
                        isActive
                          ? 'bg-[#111111] text-[#F2F0EB]'
                          : 'text-[#595651] hover:bg-[#DDD9D0] hover:text-[#111111]'
                      }`}
                    >
                      <span className="font-mono-tabular mr-1.5 opacity-60">0{idx + 1}</span>
                      <span className="hidden sm:inline">{view.label}</span>
                      <span className="sm:hidden">View {idx + 1}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Contiguous Purchase Module */}
            <div className="flex flex-1 flex-col overflow-y-auto px-6 py-7 md:col-span-5 md:h-full md:px-9 md:py-10">
              <div className="pr-10">
                <div className="flex items-center gap-2.5 text-[11px] uppercase tracking-[0.18em] text-[#595651]">
                  <span className="font-mono-tabular">{product.sku}</span>
                  <span aria-hidden="true">·</span>
                  <span>{product.collection}</span>
                </div>
                <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-[0.94] tracking-[0.01em] text-[#111111]">
                  {product.name}
                </h2>
                <div className="mt-3 flex items-baseline justify-between gap-4 border-b border-[#111111]/15 pb-5">
                  <span className="font-mono-tabular text-xl font-medium text-[#111111]">
                    {formatInr(product.priceInr)}
                  </span>
                  <span className="text-[11px] uppercase tracking-[0.16em] text-[#595651]">
                    Incl. all taxes · India
                  </span>
                </div>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-[#3B3935]">
                {product.description}
              </p>

              {/* Colour selector */}
              <div className="mt-6">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em]">
                  <span className="text-[#595651]">Colour</span>
                  <span className="font-medium text-[#111111]">{activeColor.name}</span>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  {product.colors.map((color) => {
                    const active = color.id === activeColor.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => setSelectedColorId(color.id)}
                        aria-label={`Select ${color.name}`}
                        aria-pressed={active}
                        className={`flex h-9 w-9 items-center justify-center border transition-colors ${
                          active ? 'border-[#111111]' : 'border-[#111111]/18 hover:border-[#111111]/55'
                        }`}
                      >
                        <span
                          className="h-6 w-6 border border-[#111111]/15"
                          style={{ backgroundColor: color.hex }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size selector */}
              <div className="mt-6">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em]">
                  <span className="text-[#595651]">Select Size</span>
                  <button
                    type="button"
                    onClick={() => setShowFitGuide((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-[#111111] underline underline-offset-4 transition-opacity hover:opacity-65"
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    <span>Fit Guide</span>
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
                    const active = size === selectedSize;
                    const stockCount = getVariantStockCount(product, activeColor.id, size);
                    const outOfStock = stockCount !== null && stockCount <= 0;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={outOfStock}
                        onClick={() => !outOfStock && setSelectedSize(size)}
                        aria-pressed={active}
                        aria-label={outOfStock ? `Size ${size} — Out of stock` : `Size ${size}`}
                        className={`h-11 border px-2 text-xs font-medium uppercase tracking-[0.08em] transition-colors ${
                          outOfStock
                            ? 'cursor-not-allowed border-[#111111]/15 bg-[#EAE6DE]/75 text-[#6B665F] line-through'
                            : active
                              ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                              : 'border-[#111111]/20 bg-transparent text-[#111111] hover:border-[#111111]'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>

                {showFitGuide && (
                  <div className="mt-3 border border-[#111111]/15 bg-[#E9E5DD] p-4 text-xs leading-relaxed text-[#3B3935]">
                    <p className="font-semibold uppercase tracking-[0.14em] text-[#111111]">
                      {product.fit}
                    </p>
                    <p className="mt-1.5">
                      {product.measurementNote ||
                        'Per-SKU measurements have not been recorded for this piece yet.'}
                    </p>
                    {product.sizeChart && product.sizeChart.length > 0 && sizeChartColumns.length > 0 && (
                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full border-collapse text-left text-[11px]">
                          <thead>
                            <tr className="border-b border-[#111111]/18 text-[10px] uppercase tracking-[0.14em] text-[#4B4742]">
                              <th className="py-1.5 pr-3">Size</th>
                              {sizeChartColumns.map((col, idx) => (
                                <th
                                  key={col.key}
                                  className={`py-1.5 ${idx < sizeChartColumns.length - 1 ? 'pr-3' : ''}`}
                                >
                                  {col.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#111111]/10 font-mono-tabular">
                            {product.sizeChart.map((row) => (
                              <tr
                                key={row.size}
                                className={row.size === selectedSize ? 'font-semibold text-[#111111]' : 'text-[#3B3935]'}
                              >
                                <td className="py-1.5 pr-3">{row.size}</td>
                                {sizeChartColumns.map((col, idx) => (
                                  <td
                                    key={col.key}
                                    className={`py-1.5 ${idx < sizeChartColumns.length - 1 ? 'pr-3' : ''}`}
                                  >
                                    {formatMeasurementCm(row[col.key])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="mt-7 flex gap-3">
                <button
                  type="button"
                  disabled={isVariantOutOfStock}
                  onClick={handleAdd}
                  className="inline-flex h-13 flex-1 items-center justify-center gap-2 bg-[#111111] px-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isVariantOutOfStock ? (
                    <span>Out of Stock</span>
                  ) : justAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <span>Add to Bag — {formatInr(product.priceInr)}</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                  aria-pressed={isSaved}
                  className={`flex h-13 w-13 shrink-0 items-center justify-center border transition-colors ${
                    isSaved
                      ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                      : 'border-[#111111]/25 text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  <Heart className={`h-4 w-4 stroke-[1.6] ${isSaved ? 'fill-current' : ''}`} />
                </button>
              </div>

              {onOpenFullPage && (
                <button
                  type="button"
                  onClick={() => onOpenFullPage(product, activeColor.id)}
                  className="vanta-link-underline group mt-4 inline-flex w-fit items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#111111] transition-opacity hover:opacity-75"
                >
                  <span>Open Full Editorial Page</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              )}

              {/* Specifications Accordions */}
              <div className="mt-8 divide-y divide-[#111111]/15 border-t border-b border-[#111111]/15">
                {[
                  {
                    id: 'details' as const,
                    label: 'Construction & Textile',
                    content: (
                      <div className="space-y-2 pb-4 text-xs leading-relaxed text-[#45423E]">
                        <p>
                          <span className="font-semibold text-[#111111]">{product.gsm}</span> — {product.fabric}
                        </p>
                        <p className="text-[#595651]">{product.origin}</p>
                        <ul className="mt-2 space-y-1.5 pl-4 list-disc">
                          {product.details.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    ),
                  },
                  {
                    id: 'care' as const,
                    label: 'Garment Care',
                    content: (
                      <ul className="space-y-1.5 pb-4 pl-4 text-xs text-[#45423E] list-disc">
                        {product.care.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    ),
                  },
                  {
                    id: 'shipping' as const,
                    label: 'Shipping & Returns (India)',
                    content: (
                      <p className="pb-4 text-xs leading-relaxed text-[#45423E]">
                        Complimentary express air shipping across India on orders over ₹10,000. Dispatched within 48 hours from Jaipur, Rajasthan. Unworn garments eligible for 14-day exchange or return.
                      </p>
                    ),
                  },
                ].map((section) => {
                  const isOpen = openSection === section.id;
                  return (
                    <div key={section.id}>
                      <button
                        type="button"
                        onClick={() => setOpenSection(isOpen ? null : section.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between py-4 text-left text-[11px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-opacity hover:opacity-75"
                      >
                        <span>{section.label}</span>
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
                            {section.content}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

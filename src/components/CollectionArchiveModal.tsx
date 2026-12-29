import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Heart, X } from 'lucide-react';
import { AudienceSegment, Product, ProductCategory } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';

interface CollectionArchiveModalProps {
  open: boolean;
  initialSegment: AudienceSegment;
  products: Product[];
  wishlistIds: string[];
  onClose: () => void;
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (product: Product) => void;
}

export function CollectionArchiveModal({
  open,
  initialSegment,
  products,
  wishlistIds,
  onClose,
  onToggleWishlist,
  onOpenProduct,
}: CollectionArchiveModalProps) {
  const [segment, setSegment] = useState<AudienceSegment>(initialSegment);
  const [category, setCategory] = useState<'all' | ProductCategory>('all');
  const [sortBy, setSortBy] = useState<'curated' | 'price-asc' | 'price-desc'>('curated');

  useEffect(() => {
    setSegment(initialSegment);
  }, [initialSegment, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const base = products.filter((p) => {
      const matchSeg = segment === 'all' || p.segment.includes(segment);
      const matchCat = category === 'all' || p.category === category;
      return matchSeg && matchCat;
    });
    if (sortBy === 'price-asc') return [...base].sort((a, b) => a.priceInr - b.priceInr);
    if (sortBy === 'price-desc') return [...base].sort((a, b) => b.priceInr - a.priceInr);
    return base;
  }, [products, segment, category, sortBy]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#F2F0EB] text-[#111111]"
          role="dialog"
          aria-modal="true"
          aria-label="Full VANTA Collection Archive"
        >
          {/* Sticky Top Bar */}
          <div className="border-b border-[#111111]/15 bg-[#F2F0EB] px-5 py-5 md:px-10">
            <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
              <div>
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
                  Archive 04 · Full Catalog
                </span>
                <h2 className="font-display text-3xl font-bold uppercase leading-none text-[#111111] md:text-4xl">
                  All Collections
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close archive"
                className="flex h-11 w-11 items-center justify-center border border-[#111111]/20 text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
              >
                <X className="h-5 w-5 stroke-[1.5]" />
              </button>
            </div>

            {/* Filter controls */}
            <div className="mx-auto mt-5 flex max-w-[1600px] flex-wrap items-center justify-between gap-4 border-t border-[#111111]/12 pt-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-medium uppercase tracking-[0.16em]">
                {(['all', 'men', 'women', 'unisex'] as AudienceSegment[]).map((seg) => (
                  <button
                    key={seg}
                    type="button"
                    onClick={() => setSegment(seg)}
                    className={`pb-0.5 transition-colors ${
                      segment === seg
                        ? 'border-b border-[#111111] text-[#111111]'
                        : 'text-[#595651] hover:text-[#111111]'
                    }`}
                  >
                    {seg === 'all' ? 'All' : seg}
                  </button>
                ))}
                <span aria-hidden="true" className="text-[#111111]/20">
                  |
                </span>
                {(['all', 'outerwear', 'hoodies', 'tees', 'trousers'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`pb-0.5 transition-colors ${
                      category === cat
                        ? 'border-b border-[#111111] text-[#111111]'
                        : 'text-[#595651] hover:text-[#111111]'
                    }`}
                  >
                    {cat === 'all' ? 'All Types' : cat}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.16em]">
                <span className="text-[#595651]">Sort</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort products"
                  className="border-b border-[#111111]/30 bg-transparent py-1 text-[#111111] outline-none"
                >
                  <option value="curated">Curated Order</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>

          {/* Scrollable Catalog */}
          <div className="flex-1 overflow-y-auto px-5 py-10 md:px-10">
            <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((product) => {
                const isSaved = wishlistIds.includes(product.id);
                return (
                  <article key={product.id} className="group flex flex-col">
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#DDD9D0]">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product)}
                        className="block h-full w-full text-left"
                        aria-label={`Explore ${product.name}`}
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
                            alt={`${product.name} secondary view`}
                            objectPosition={product.hoverObjectPosition}
                            scale={product.hoverScale ?? 1.04}
                            monochrome={product.hoverMonochrome}
                            className="h-full w-full"
                          />
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product.id)}
                        aria-label={isSaved ? 'Remove from wishlist' : 'Save piece'}
                        className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center transition-colors ${
                          isSaved
                            ? 'bg-[#111111] text-[#F2F0EB]'
                            : 'bg-[#F2F0EB]/85 text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB]'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 stroke-[1.6] ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <div className="mt-3 flex items-start justify-between gap-3 border-t border-[#111111]/14 pt-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="text-left text-sm font-semibold text-[#111111] hover:opacity-65"
                        >
                          {product.name}
                        </button>
                        <p className="mt-0.5 text-[11px] uppercase tracking-[0.12em] text-[#595651]">
                          {product.gsm} · {product.category}
                        </p>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-sm text-[#111111]">
                        {formatInr(product.priceInr)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="mt-2 inline-flex w-fit items-center gap-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651] hover:text-[#111111]"
                    >
                      <span>Explore</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

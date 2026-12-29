import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { Product } from '../types';
import { formatInr, POPULAR_SEARCHES } from '../data/catalog';
import { EditorialImage } from './EditorialImage';

interface SearchOverlayProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
}

export function SearchOverlay({
  open,
  products,
  onClose,
  onSelectProduct,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products.filter((p) => {
      const hay = [
        p.name,
        p.subtitle,
        p.category,
        p.collection,
        p.gsm,
        p.fabric,
        p.sku,
        ...p.colors.map((c) => c.name),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, products]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#080808]/96 text-[#F2F0EB] backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Search VANTA Archive"
        >
          <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col overflow-hidden px-5 py-6 md:px-10 md:py-10">
            {/* Search Input Header */}
            <div className="flex items-center justify-between gap-4 border-b border-[#F2F0EB]/22 pb-5">
              <div className="flex flex-1 items-center gap-4">
                <Search className="h-5 w-5 shrink-0 text-[#B6B0A7]" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search outerwear, 520 GSM hoodie, trousers, SKU..."
                  className="w-full bg-transparent text-lg font-light text-[#F2F0EB] placeholder-[#898989] outline-none md:text-2xl"
                />
              </div>
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="flex h-11 w-11 shrink-0 items-center justify-center text-[#F2F0EB] transition-opacity hover:opacity-65"
              >
                <X className="h-5 w-5 stroke-[1.5]" />
              </button>
            </div>

            {/* Suggested queries */}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] uppercase tracking-[0.18em]">
              <span className="text-[#898989]">Quick Terms:</span>
              {POPULAR_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="text-[#B6B0A7] transition-colors hover:text-[#F2F0EB] hover:underline underline-offset-4"
                >
                  {term}
                </button>
              ))}
            </div>

            {/* Results Grid */}
            <div className="mt-10 flex-1 overflow-y-auto pb-8">
              <div className="mb-6 flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[#898989]">
                <span>{query.trim() ? `Matches (${results.length})` : 'Curated Archive Highlights'}</span>
                <span>Press ESC to close</span>
              </div>

              {results.length === 0 ? (
                <div className="py-20 text-center">
                  <p className="font-display text-3xl uppercase text-[#F2F0EB]">
                    No garments matched “{query}”.
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="mt-5 border border-[#F2F0EB]/35 px-6 py-3 text-[11px] uppercase tracking-[0.18em] text-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]"
                  >
                    View All Pieces
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {results.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectProduct(product);
                      }}
                      className="group flex flex-col text-left"
                    >
                      <div className="aspect-[3/4] w-full overflow-hidden bg-[#1A1A1A]">
                        <EditorialImage
                          src={product.primaryImage}
                          alt={product.name}
                          objectPosition={product.primaryObjectPosition}
                          className="h-full w-full"
                          imgClassName="group-hover:scale-[1.05]"
                        />
                      </div>
                      <div className="mt-3 flex items-start justify-between gap-2 border-t border-[#F2F0EB]/14 pt-3">
                        <div>
                          <div className="text-sm font-medium text-[#F2F0EB]">
                            {product.name}
                          </div>
                          <div className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-[#898989]">
                            {product.gsm} · {product.category}
                          </div>
                        </div>
                        <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#B6B0A7] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                      <div className="font-mono-tabular mt-1.5 text-xs text-[#B6B0A7]">
                        {formatInr(product.priceInr)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

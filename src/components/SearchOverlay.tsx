import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowUpRight, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { Product, StylePreferences } from '../types';
import { formatInr, POPULAR_SEARCHES } from '../data/catalog';
import { EditorialImage } from './EditorialImage';
import { AiClientError, AiSearchResponse, requestAiSearch } from '../lib/aiClient';

interface SearchOverlayProps {
  open: boolean;
  products: Product[];
  preferences?: StylePreferences | null;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAskStylist?: (prompt?: string) => void;
}

const AI_SEARCH_SUGGESTIONS = [
  'Minimal black oversized hoodie',
  'Heavyweight outerwear for evening layering',
  'Relaxed wide-leg trousers in dark tones',
  'Essential pieces under ₹6,000',
];

export function SearchOverlay({
  open,
  products,
  preferences,
  onClose,
  onSelectProduct,
  onAskStylist,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiSearchResponse | null>(null);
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

  const keywordResults = useMemo(() => {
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
        p.fit,
        p.description,
        p.sku,
        ...p.colors.map((c) => c.name),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, products]);

  const displayedResults = useMemo(() => {
    if (aiResult) {
      return aiResult.matchedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p));
    }
    return keywordResults;
  }, [aiResult, keywordResults, products]);

  const handleRunAiSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (q.length < 2) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await requestAiSearch({
        query: q,
        products,
        preferences,
      });
      setAiResult(res);
    } catch (err) {
      setAiResult(null);
      setAiError(
        err instanceof AiClientError
          ? err.message
          : 'AI descriptive search is unavailable right now. Showing standard keyword matches.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    void handleRunAiSearch();
  };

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
            <form
              onSubmit={handleSubmit}
              className="flex items-center justify-between gap-3 border-b border-[#F2F0EB]/22 pb-5"
            >
              <div className="flex flex-1 items-center gap-3 md:gap-4">
                <Search className="h-5 w-5 shrink-0 text-[#B6B0A7]" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (aiResult) setAiResult(null);
                    if (aiError) setAiError(null);
                  }}
                  placeholder="Search SKU, garment, or describe a fit, fabric, or occasion..."
                  className="w-full bg-transparent text-base font-light text-[#F2F0EB] placeholder-[#898989] outline-none md:text-2xl"
                />
              </div>

              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setAiResult(null);
                    setAiError(null);
                  }}
                  className="hidden text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7] transition-colors hover:text-[#F2F0EB] sm:inline"
                >
                  Clear
                </button>
              )}

              <button
                type="submit"
                disabled={aiLoading || query.trim().length < 2}
                className="inline-flex h-11 shrink-0 items-center gap-2 border border-[#F2F0EB]/35 px-3.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB] whitespace-nowrap transition-colors hover:bg-[#F2F0EB] hover:text-[#080808] disabled:cursor-not-allowed disabled:opacity-40 sm:px-4"
              >
                {aiLoading ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">{aiLoading ? 'Searching...' : 'AI Search'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="flex h-11 w-11 shrink-0 items-center justify-center text-[#F2F0EB] transition-opacity hover:opacity-65"
              >
                <X className="h-5 w-5 stroke-[1.5]" />
              </button>
            </form>

            {/* Quick keyword terms + descriptive AI queries */}
            <div className="mt-5 space-y-2.5 text-[11px] uppercase tracking-[0.16em]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="text-[#898989]">Quick Terms:</span>
                {POPULAR_SEARCHES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      setAiResult(null);
                      setAiError(null);
                    }}
                    className="text-[#B6B0A7] transition-colors hover:text-[#F2F0EB] hover:underline underline-offset-4"
                  >
                    {term}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-[#898989]">Describe:</span>
                {AI_SEARCH_SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setQuery(s);
                      void handleRunAiSearch(s);
                    }}
                    className="border border-[#F2F0EB]/16 px-2.5 py-1 text-[10px] text-[#B6B0A7] transition-colors hover:border-[#F2F0EB]/50 hover:text-[#F2F0EB]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* AI Error / Interpretation Banner */}
            {aiError && (
              <div className="mt-6 flex items-start gap-2.5 border border-[#D7B36A]/40 bg-[#D7B36A]/8 px-4 py-3 text-xs text-[#F2F0EB]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D7B36A]" />
                <span>
                  {aiError} Showing standard keyword matches ({keywordResults.length}).
                </span>
              </div>
            )}

            {aiResult && (
              <div className="mt-6 flex flex-col justify-between gap-3 border border-[#F2F0EB]/16 bg-[#0E0E0E] px-4 py-3.5 sm:flex-row sm:items-center">
                <div className="text-xs leading-relaxed text-[#B6B0A7]">
                  <span className="mr-2 text-[10px] uppercase tracking-[0.18em] text-[#F2F0EB]">
                    AI Interpretation:
                  </span>
                  {aiResult.interpretation}
                </div>
                {aiResult.refinements.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {aiResult.refinements.map((ref) => (
                      <button
                        key={ref}
                        type="button"
                        onClick={() => {
                          const next = `${query.trim()} ${ref}`.trim();
                          setQuery(next);
                          void handleRunAiSearch(next);
                        }}
                        className="border border-[#F2F0EB]/22 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]"
                      >
                        + {ref}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Results Grid */}
            <div className="mt-8 flex-1 overflow-y-auto pb-8">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-[0.18em] text-[#898989]">
                <span>
                  {aiResult
                    ? `AI Matches (${displayedResults.length})`
                    : query.trim()
                    ? `Keyword Matches (${displayedResults.length})`
                    : 'Curated Archive Highlights'}
                </span>
                <div className="flex items-center gap-5">
                  {onAskStylist && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onAskStylist(query.trim() || undefined);
                      }}
                      className="text-[#F2F0EB] underline underline-offset-4 hover:opacity-75"
                    >
                      Open AI Stylist
                    </button>
                  )}
                  <span>ESC to close</span>
                </div>
              </div>

              {displayedResults.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="font-display text-3xl uppercase text-[#F2F0EB]">
                    No garments matched “{query}”.
                  </p>
                  <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#898989]">
                    {aiResult?.noMatchReason ||
                      'Try searching by category (outerwear, hoodies, tees, trousers, footwear, accessories), GSM weight, or run AI Search for descriptive matching.'}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {!aiResult && query.trim().length >= 2 && (
                      <button
                        type="button"
                        onClick={() => void handleRunAiSearch()}
                        className="inline-flex items-center gap-2 border border-[#F2F0EB] bg-[#F2F0EB] px-6 py-3 text-[11px] uppercase tracking-[0.18em] text-[#080808]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Try AI Search</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setAiResult(null);
                        setAiError(null);
                      }}
                      className="border border-[#F2F0EB]/35 px-6 py-3 text-[11px] uppercase tracking-[0.18em] text-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]"
                    >
                      View All Pieces
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {displayedResults.map((product) => (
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

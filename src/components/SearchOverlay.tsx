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
  const inFlightControllerRef = useRef<AbortController | null>(null);

  const cancelInFlightAiSearch = () => {
    if (inFlightControllerRef.current) {
      inFlightControllerRef.current.abort();
      inFlightControllerRef.current = null;
    }
    setAiLoading(false);
  };

  useEffect(() => {
    if (!open) {
      cancelInFlightAiSearch();
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      cancelInFlightAiSearch();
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
    inFlightControllerRef.current?.abort();
    const controller = new AbortController();
    inFlightControllerRef.current = controller;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await requestAiSearch({
        query: q,
        products,
        preferences,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setAiResult(res);
    } catch (err) {
      if (controller.signal.aborted || (err instanceof AiClientError && err.code === 'AI_ABORTED')) {
        return;
      }
      setAiResult(null);
      setAiError(
        err instanceof AiClientError
          ? err.message
          : 'AI descriptive search is unavailable right now. Showing standard keyword matches.'
      );
    } finally {
      if (inFlightControllerRef.current === controller) {
        inFlightControllerRef.current = null;
        setAiLoading(false);
      }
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
          <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col overflow-hidden">
            {/* Search Input Header */}
            <div className="shrink-0 px-5 pt-5 md:px-10 md:pt-7">
              <form
                onSubmit={handleSubmit}
                className="flex items-center justify-between gap-3 border-b border-[#F2F0EB]/22 pb-4"
              >
                <div className="flex flex-1 items-center gap-3 md:gap-4">
                  <Search className="h-5 w-5 shrink-0 text-[#B8B2A8]" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      cancelInFlightAiSearch();
                      setQuery(e.target.value);
                      if (aiResult) setAiResult(null);
                      if (aiError) setAiError(null);
                    }}
                    placeholder="Search SKU, garment, or describe a fit, fabric, or occasion..."
                    className="w-full bg-transparent text-base font-light text-[#F2F0EB] placeholder-[#A39D94] outline-none md:text-2xl"
                  />
                </div>

                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      cancelInFlightAiSearch();
                      setQuery('');
                      setAiResult(null);
                      setAiError(null);
                    }}
                    className="hidden shrink-0 px-2 text-[11px] uppercase tracking-[0.18em] text-[#C4BEB4] transition-colors hover:text-[#F2F0EB] sm:inline"
                  >
                    Clear
                  </button>
                )}

                <button
                  type="submit"
                  disabled={aiLoading || query.trim().length < 2}
                  className="inline-flex h-11 shrink-0 items-center gap-2 border border-[#F2F0EB]/35 bg-[#131312] px-4 text-[10px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB] whitespace-nowrap transition-colors hover:bg-[#F2F0EB] hover:text-[#080808] disabled:cursor-not-allowed disabled:opacity-40"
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
                  className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#F2F0EB]/18 text-[#F2F0EB] transition-colors hover:border-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]"
                >
                  <X className="h-5 w-5 stroke-[1.5]" />
                </button>
              </form>
            </div>

            {/* Scrollable Overlay Content */}
            <div className="flex-1 overflow-y-auto px-5 pb-12 pt-5 md:px-10 md:pt-6">
              {/* Structured Discovery Grid — collapses neatly while typing a query */}
              {!query.trim() && !aiResult ? (
                <div className="grid grid-cols-1 gap-6 border-b border-[#F2F0EB]/14 pb-6 lg:grid-cols-12 lg:gap-8">
                  <div className="lg:col-span-6">
                    <p className="mb-3 font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                      Quick Terms
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {POPULAR_SEARCHES.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => {
                            cancelInFlightAiSearch();
                            setQuery(term);
                            setAiResult(null);
                            setAiError(null);
                          }}
                          className="border border-[#F2F0EB]/20 bg-[#131312] px-3 py-1.5 text-[11px] uppercase tracking-[0.13em] text-[#D8D3CA] whitespace-nowrap transition-colors hover:border-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <p className="mb-3 font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                      Describe for AI Search
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {AI_SEARCH_SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setQuery(s);
                            void handleRunAiSearch(s);
                          }}
                          className="flex items-center justify-between gap-2 border border-[#F2F0EB]/20 bg-[#131312] px-3.5 py-2.5 text-left text-xs text-[#D8D3CA] transition-colors hover:border-[#F2F0EB]/65 hover:text-[#F2F0EB]"
                        >
                          <span className="line-clamp-1">{s}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#B8B2A8]" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 border-b border-[#F2F0EB]/12 pb-4">
                  <span className="mr-1 font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#B8B2A8]">
                    Try:
                  </span>
                  {POPULAR_SEARCHES.slice(0, 6).map((term) => {
                    const active = query.trim().toLowerCase() === term.toLowerCase();
                    return (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          cancelInFlightAiSearch();
                          setQuery(term);
                          setAiResult(null);
                          setAiError(null);
                        }}
                        className={`border px-3 py-1 text-[10px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors ${
                          active
                            ? 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808] font-semibold'
                            : 'border-[#F2F0EB]/20 bg-[#131312] text-[#C4BEB4] hover:border-[#F2F0EB]/60 hover:text-[#F2F0EB]'
                        }`}
                      >
                        {term}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* AI Error / Interpretation Banner */}
              {aiError && (
                <div className="mt-5 flex items-start gap-2.5 border border-[#D7B36A]/45 bg-[#D7B36A]/10 px-4 py-3 text-xs text-[#F2F0EB]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D7B36A]" />
                  <span>
                    {aiError} Showing standard keyword matches ({keywordResults.length}).
                  </span>
                </div>
              )}

              {aiResult && (
                <div className="mt-5 flex flex-col justify-between gap-3 border border-[#F2F0EB]/20 bg-[#131312] px-4 py-3.5 sm:flex-row sm:items-center">
                  <div className="text-xs leading-relaxed text-[#C4BEB4]">
                    <span className="mr-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]">
                      AI Interpretation:
                    </span>
                    {aiResult.interpretation}
                  </div>
                  {aiResult.refinements.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {aiResult.refinements.map((ref) => (
                        <button
                          key={ref}
                          type="button"
                          onClick={() => {
                            const next = `${query.trim()} ${ref}`.trim();
                            setQuery(next);
                            void handleRunAiSearch(next);
                          }}
                          className="border border-[#F2F0EB]/25 px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#F2F0EB] whitespace-nowrap hover:bg-[#F2F0EB] hover:text-[#080808]"
                        >
                          + {ref}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Results Grid */}
              <div className="mt-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-[11px] uppercase tracking-[0.18em] text-[#B8B2A8]">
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
                    <span className="font-mono-tabular text-[10px]">ESC to close</span>
                  </div>
                </div>

                {displayedResults.length === 0 ? (
                  <div className="border border-[#F2F0EB]/14 bg-[#131312] py-16 px-6 text-center">
                    <p className="font-display text-3xl uppercase text-[#F2F0EB]">
                      No garments matched “{query}”.
                    </p>
                    <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#C4BEB4]">
                      {aiResult?.noMatchReason ||
                        'Try searching by category (outerwear, hoodies, tees, trousers, footwear, accessories), GSM weight, or run AI Search for descriptive matching.'}
                    </p>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      {!aiResult && query.trim().length >= 2 && (
                        <button
                          type="button"
                          onClick={() => void handleRunAiSearch()}
                          className="inline-flex h-11 items-center gap-2 border border-[#F2F0EB] bg-[#F2F0EB] px-6 text-[11px] font-medium uppercase tracking-[0.18em] text-[#080808]"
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
                        className="h-11 border border-[#F2F0EB]/35 px-6 text-[11px] uppercase tracking-[0.18em] text-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]"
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
                        className="group flex flex-col border border-[#F2F0EB]/14 bg-[#131312] text-left transition-colors hover:border-[#F2F0EB]/45"
                      >
                        <div className="aspect-[4/5] w-full overflow-hidden bg-[#1A1A1A]">
                          <EditorialImage
                            src={product.primaryImage}
                            alt={product.name}
                            objectPosition={product.primaryObjectPosition}
                            className="h-full w-full"
                            imgClassName="group-hover:scale-[1.04]"
                          />
                        </div>
                        <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-semibold text-[#F2F0EB]">
                                {product.name}
                              </div>
                              <div className="mt-1 text-[11px] uppercase tracking-[0.13em] text-[#B8B2A8]">
                                {product.gsm} · {product.category}
                              </div>
                            </div>
                            <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#B8B2A8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F2F0EB]" />
                          </div>
                          <div className="font-mono-tabular pt-1 text-xs font-medium text-[#F2F0EB]">
                            {formatInr(product.priceInr)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  Bookmark,
  Check,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { GarmentSize, Product, StylePreferences } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';
import { StylistTab } from '../utils/collectionRouting';
import {
  AiClientError,
  AiOutfit,
  AiStylistResponse,
  fetchAiStatus,
  requestAiStylist,
} from '../lib/aiClient';
import {
  getFirstAvailableVariant,
  getPersonalizedRecommendations,
  hasAnyStylePreference,
} from '../utils/recommendations';
import { OutfitBuilder } from './OutfitBuilder';
import { StylePreferencesSection } from './StylePreferencesSection';

interface StylistPageProps {
  initialTab: StylistTab;
  initialPrompt?: string;
  products: Product[];
  preferences: StylePreferences;
  persistenceNote: string;
  wishlistIds: string[];
  orderedProductIds: string[];
  dismissedRecIds: string[];
  onTabChange: (tab: StylistTab) => void;
  onSavePreferences: (prefs: StylePreferences) => Promise<void> | void;
  onDismissRecommendation: (productId: string) => void;
  onResetDismissedRecs: () => void;
  onAddToBag: (product: Product, colorId: string, size: GarmentSize) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (product: Product, colorId?: string) => void;
}

const PROMPT_PRESETS = [
  'Minimal monochrome evening outfit',
  'Relaxed streetwear outfit under ₹15,000',
  'Style oversized black trousers',
  'Heavyweight winter layering look',
  'Everyday studio look with warm neutrals',
];

export function StylistPage({
  initialTab,
  initialPrompt,
  products,
  preferences,
  persistenceNote,
  wishlistIds,
  orderedProductIds,
  dismissedRecIds,
  onTabChange,
  onSavePreferences,
  onDismissRecommendation,
  onResetDismissedRecs,
  onAddToBag,
  onToggleWishlist,
  onOpenProduct,
}: StylistPageProps) {
  const [activeTab, setActiveTab] = useState<StylistTab>(initialTab);
  const [prompt, setPrompt] = useState(initialPrompt ?? '');
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiStylistResponse | null>(null);
  const [addedKeys, setAddedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let alive = true;
    void fetchAiStatus().then((status) => {
      if (alive) setAiConfigured(status.configured);
    });
    return () => {
      alive = false;
    };
  }, []);

  const publishedProducts = useMemo(
    () => products.filter((p) => (p.status ?? 'published') === 'published'),
    [products]
  );

  const personalizedRecs = useMemo(
    () =>
      getPersonalizedRecommendations(publishedProducts, {
        preferences,
        wishlistIds,
        orderedProductIds,
        dismissedIds: dismissedRecIds,
        limit: 4,
      }),
    [publishedProducts, preferences, wishlistIds, orderedProductIds, dismissedRecIds]
  );

  const handleSelectTab = (tab: StylistTab) => {
    setActiveTab(tab);
    onTabChange(tab);
  };

  const runStylist = async (overridePrompt?: string) => {
    const q = (overridePrompt ?? prompt).trim();
    if (!q || q.length < 3) return;
    setLoading(true);
    setError(null);
    try {
      const contextIds = Array.from(new Set([...wishlistIds, ...orderedProductIds]));
      const res = await requestAiStylist({
        prompt: q,
        products: publishedProducts,
        preferences,
        contextProductIds: contextIds,
      });
      setResult(res);
    } catch (err) {
      setError(
        err instanceof AiClientError
          ? err.message
          : 'Unable to reach the AI styling service right now.'
      );
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim().length >= 3) {
      setPrompt(initialPrompt);
      void runStylist(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleAddOutfit = (outfit: AiOutfit, outfitIdx: number) => {
    const key = `outfit-${outfitIdx}`;
    let addedAny = false;
    for (const item of outfit.items) {
      const product = publishedProducts.find((p) => p.id === item.productId);
      if (!product) continue;
      const variant = getFirstAvailableVariant(product);
      if (!variant.inStock) continue;
      onAddToBag(product, variant.colorId, variant.size);
      addedAny = true;
    }
    if (addedAny) {
      setAddedKeys((prev) => ({ ...prev, [key]: true }));
      window.setTimeout(() => {
        setAddedKeys((prev) => ({ ...prev, [key]: false }));
      }, 2800);
    }
  };

  const prefsConfigured = hasAnyStylePreference(preferences);

  return (
    <main className="min-h-screen bg-[#080808] pt-24 text-[#F2F0EB] md:pt-28">
      <div className="mx-auto w-full max-w-[1440px] px-5 pb-24 md:px-10 lg:px-12">
        {/* Editorial Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="border-b border-[#F2F0EB]/16 pb-10"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 text-[11px] uppercase tracking-[0.22em] text-[#B8B2A8]">
            <span>VANTA / Styling Desk — Archive 04</span>
            <span>
              {aiConfigured === false
                ? 'AI Provider Offline — Catalog Tools Active'
                : aiConfigured === true
                ? 'Gemini Personal Styling Active'
                : 'Checking Styling Service'}
            </span>
          </div>
          <h1 className="mt-4 font-display text-4xl font-semibold uppercase tracking-[0.03em] text-[#F2F0EB] sm:text-5xl md:text-6xl">
            Personal Styling
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#B6B0A7] md:text-base">
            Build architectural looks from real Archive 04 pieces — outerwear through footwear and accessories — explore pairings matched
            to your silhouette and budget, or assemble an outfit piece by piece.
          </p>

          {/* Structured Navigation Tabs */}
          <div className="no-scrollbar mt-8 flex flex-nowrap gap-2.5 overflow-x-auto border-t border-[#F2F0EB]/12 pt-6 sm:flex-wrap sm:overflow-visible">
            {(
              [
                { id: 'stylist', label: 'AI Stylist' },
                { id: 'builder', label: 'Outfit Builder' },
                { id: 'profile', label: `Style Profile${prefsConfigured ? ' · Active' : ''}` },
              ] as { id: StylistTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`h-10 border px-4 text-[11px] font-medium uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808] font-semibold'
                      : 'border-[#F2F0EB]/20 bg-[#131312] text-[#D0CAC0] hover:border-[#F2F0EB]/60 hover:text-[#F2F0EB]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Active Tab Body */}
        <div className="pt-12">
          {activeTab === 'stylist' && (
            <div className="space-y-16">
              {/* Stylist Prompt Form */}
              <div className="space-y-6">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runStylist();
                  }}
                  className="space-y-4"
                >
                  <label
                    htmlFor="vanta-stylist-prompt"
                    className="block text-[11px] uppercase tracking-[0.2em] text-[#B8B2A8]"
                  >
                    Describe an occasion, mood, garment, or INR budget
                  </label>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <input
                      id="vanta-stylist-prompt"
                      type="text"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      maxLength={600}
                      placeholder="e.g., Suggest a monochrome evening outfit under ₹15,000..."
                      className="flex-1 border border-[#F2F0EB]/28 bg-[#131312] px-5 py-4 text-sm text-[#F2F0EB] placeholder-[#A39D94] outline-none transition-colors focus:border-[#F2F0EB]"
                    />
                    <button
                      type="submit"
                      disabled={loading || prompt.trim().length < 3}
                      className="inline-flex shrink-0 items-center justify-center gap-2 border border-[#F2F0EB] bg-[#F2F0EB] px-8 py-4 text-[11px] font-medium uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-transparent hover:text-[#F2F0EB] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {loading ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>{loading ? 'Curating...' : 'Curate Outfits'}</span>
                    </button>
                  </div>
                </form>

                {/* Structured Preset Prompts Grid */}
                <div className="space-y-3">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#B8B2A8]">
                    Suggested Prompts
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {PROMPT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setPrompt(preset);
                          void runStylist(preset);
                        }}
                        disabled={loading}
                        className="flex items-center justify-between gap-2 border border-[#F2F0EB]/20 bg-[#131312] px-4 py-3 text-left text-xs text-[#D8D3CA] transition-colors hover:border-[#F2F0EB]/65 hover:text-[#F2F0EB] disabled:opacity-50"
                      >
                        <span className="line-clamp-1">{preset}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#B8B2A8]" />
                      </button>
                    ))}
                  </div>
                </div>

                {prefsConfigured && (
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B8B2A8]">
                    Incorporating your optional Style Profile
                    {preferences.budgetMaxInr
                      ? ` · Budget ceiling ${formatInr(preferences.budgetMaxInr)}`
                      : ''}
                    .{' '}
                    <button
                      type="button"
                      onClick={() => handleSelectTab('profile')}
                      className="text-[#F2F0EB] underline underline-offset-4"
                    >
                      Edit
                    </button>
                  </p>
                )}

                {aiConfigured === false && !error && (
                  <div className="flex items-start gap-3 border border-[#D7B36A]/40 bg-[#D7B36A]/8 px-5 py-4 text-xs leading-relaxed text-[#F2F0EB]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D7B36A]" />
                    <span>
                      Live AI styling is not currently configured on this server.
                      You can continue using the{' '}
                      <button
                        type="button"
                        onClick={() => handleSelectTab('builder')}
                        className="underline underline-offset-4"
                      >
                        Outfit Builder
                      </button>{' '}
                      and personalised catalog recommendations below without AI configuration.
                    </span>
                  </div>
                )}

                {error && (
                  <div className="flex items-start justify-between gap-4 border border-[#D7B36A]/45 bg-[#D7B36A]/8 px-5 py-4 text-xs text-[#F2F0EB]">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D7B36A]" />
                      <div>
                        <p>{error}</p>
                        <p className="mt-1 text-[#B6B0A7]">
                          Browse catalog-based recommendations below or assemble pieces manually in Outfit Builder.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void runStylist()}
                      className="shrink-0 text-[10px] uppercase tracking-[0.16em] text-[#F2F0EB] underline underline-offset-4"
                    >
                      Retry
                    </button>
                  </div>
                )}
              </div>

              {/* AI Generated Outfits */}
              {result && (
                <div className="space-y-10 border-t border-[#F2F0EB]/14 pt-10">
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                      <div className="text-[10px] uppercase tracking-[0.22em] text-[#B8B2A8]">
                        {result.fallbackUsed
                          ? 'Rule-Based Archive Pairing (Gemini Unavailable)'
                          : 'Gemini Curated · Grounded in Live Archive 04'}
                      </div>
                      {result.fallbackUsed && result.notice && (
                        <p className="mt-2 inline-flex items-start gap-2 border border-[#D7B36A]/45 bg-[#D7B36A]/10 px-3 py-2 text-[11px] text-[#F2F0EB]">
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D7B36A]" />
                          <span>{result.notice}</span>
                        </p>
                      )}
                      <h2 className="mt-2 font-display text-3xl font-semibold uppercase tracking-[0.03em] text-[#F2F0EB]">
                        {result.headline}
                      </h2>
                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#B6B0A7]">
                        {result.stylingNote}
                      </p>
                    </div>
                    {result.budgetNote && (
                      <div className="max-w-xs border-l border-[#F2F0EB]/20 pl-4 text-xs leading-relaxed text-[#B6B0A7]">
                        {result.budgetNote}
                      </div>
                    )}
                  </div>

                  {result.outfits.length === 0 ? (
                    <div className="border border-[#F2F0EB]/14 p-8 text-sm text-[#B6B0A7]">
                      No matching garments from the current live catalogue satisfied this
                      request. Try broadening your budget or garment focus.
                    </div>
                  ) : (
                    <div className="space-y-12">
                      {result.outfits.map((outfit, idx) => {
                        const resolvedItems = outfit.items
                          .map((it) => ({
                            ...it,
                            product: publishedProducts.find((p) => p.id === it.productId),
                          }))
                          .filter(
                            (x): x is { productId: string; reason: string; product: Product } =>
                              Boolean(x.product)
                          );
                        const totalInr = resolvedItems.reduce(
                          (sum, it) => sum + it.product.priceInr,
                          0
                        );
                        const addedKey = `outfit-${idx}`;
                        return (
                          <div
                            key={`${idx}-${outfit.title}`}
                            className="border border-[#F2F0EB]/18 bg-[#131312] p-6 md:p-8"
                          >
                            <div className="flex flex-col justify-between gap-4 border-b border-[#F2F0EB]/14 pb-6 md:flex-row md:items-end">
                              <div>
                                <div className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                                  Look 0{idx + 1} · {resolvedItems.length} Pieces
                                </div>
                                <h3 className="mt-1.5 font-display text-2xl font-semibold uppercase tracking-[0.04em] text-[#F2F0EB]">
                                  {outfit.title}
                                </h3>
                                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#C4BEB4]">
                                  {outfit.rationale}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-5">
                                <div className="text-right">
                                  <div className="text-[10px] uppercase tracking-[0.16em] text-[#B8B2A8]">
                                    Look Total
                                  </div>
                                  <div className="font-mono-tabular text-xl text-[#F2F0EB]">
                                    {formatInr(totalInr)}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleAddOutfit(outfit, idx)}
                                  className="inline-flex items-center gap-2 border border-[#F2F0EB] bg-[#F2F0EB] px-5 py-3 text-[10px] font-medium uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-transparent hover:text-[#F2F0EB]"
                                >
                                  {addedKeys[addedKey] ? (
                                    <>
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Added</span>
                                    </>
                                  ) : (
                                    <>
                                      <ShoppingBag className="h-3.5 w-3.5" />
                                      <span>Add Look to Bag</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                              {resolvedItems.map(({ product, reason }) => {
                                const saved = wishlistIds.includes(product.id);
                                const v = getFirstAvailableVariant(product);
                                return (
                                  <div
                                    key={product.id}
                                    className="flex flex-col border border-[#F2F0EB]/10 bg-[#080808]"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => onOpenProduct(product, v.colorId)}
                                      className="aspect-[3/4] w-full overflow-hidden bg-[#1A1A1A]"
                                    >
                                      <EditorialImage
                                        src={product.primaryImage}
                                        alt={product.name}
                                        objectPosition={product.primaryObjectPosition}
                                        className="h-full w-full"
                                        imgClassName="hover:scale-[1.04]"
                                      />
                                    </button>
                                    <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                                      <div>
                                        <div className="flex items-start justify-between gap-2">
                                          <button
                                            type="button"
                                            onClick={() => onOpenProduct(product, v.colorId)}
                                            className="text-left text-sm font-medium text-[#F2F0EB] hover:underline underline-offset-4"
                                          >
                                            {product.name}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onToggleWishlist(product.id)}
                                            aria-label={saved ? 'Remove from saved' : 'Save piece'}
                                            className="text-[#B6B0A7] hover:text-[#F2F0EB]"
                                          >
                                            <Bookmark
                                              className={`h-4 w-4 ${saved ? 'fill-[#F2F0EB] text-[#F2F0EB]' : ''}`}
                                            />
                                          </button>
                                        </div>
                                        <div className="font-mono-tabular mt-1 text-xs text-[#B6B0A7]">
                                          {formatInr(product.priceInr)} · {product.gsm}
                                        </div>
                                        <p className="mt-2.5 text-xs leading-relaxed text-[#B8B2A8]">
                                          {reason}
                                        </p>
                                      </div>

                                      <div className="flex items-center gap-2 pt-2">
                                        <button
                                          type="button"
                                          disabled={!v.inStock}
                                          onClick={() => onAddToBag(product, v.colorId, v.size)}
                                          className="flex-1 border border-[#F2F0EB]/30 py-2 text-[10px] uppercase tracking-[0.16em] text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808] disabled:opacity-40"
                                        >
                                          {v.inStock ? `Add · ${v.size}` : 'Out of Stock'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onOpenProduct(product, v.colorId)}
                                          className="inline-flex h-[34px] w-[34px] items-center justify-center border border-[#F2F0EB]/20 text-[#B6B0A7] hover:border-[#F2F0EB] hover:text-[#F2F0EB]"
                                          aria-label={`View ${product.name}`}
                                        >
                                          <ArrowUpRight className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Always-available Personalized Catalog Recommendations */}
              <section className="space-y-6 border-t border-[#F2F0EB]/14 pt-12">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.22em] text-[#B8B2A8]">
                      {prefsConfigured ? 'Matched to Your Style Profile' : 'Archive Selection'}
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-semibold uppercase tracking-[0.04em] text-[#F2F0EB] md:text-3xl">
                      Recommended for Your Wardrobe
                    </h2>
                  </div>
                  {dismissedRecIds.length > 0 && (
                    <button
                      type="button"
                      onClick={onResetDismissedRecs}
                      className="text-[11px] uppercase tracking-[0.16em] text-[#B8B2A8] underline underline-offset-4 hover:text-[#F2F0EB]"
                    >
                      Restore {dismissedRecIds.length} dismissed
                    </button>
                  )}
                </div>

                {personalizedRecs.length === 0 ? (
                  <p className="text-sm text-[#B8B2A8]">
                    You have dismissed all current recommendations.{' '}
                    <button
                      type="button"
                      onClick={onResetDismissedRecs}
                      className="text-[#F2F0EB] underline underline-offset-4"
                    >
                      Reset list
                    </button>
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {personalizedRecs.map(({ product, reason }) => (
                      <div key={product.id} className="group relative flex flex-col">
                        <button
                          type="button"
                          onClick={() => onDismissRecommendation(product.id)}
                          aria-label={`Dismiss ${product.name}`}
                          className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center bg-[#080808]/75 text-[#B6B0A7] transition-colors hover:bg-[#080808] hover:text-[#F2F0EB]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="aspect-[3/4] w-full overflow-hidden bg-[#1A1A1A]"
                        >
                          <EditorialImage
                            src={product.primaryImage}
                            alt={product.name}
                            objectPosition={product.primaryObjectPosition}
                            className="h-full w-full"
                            imgClassName="group-hover:scale-[1.04]"
                          />
                        </button>
                        <div className="mt-3 border-t border-[#F2F0EB]/12 pt-3">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenProduct(product)}
                              className="text-left text-sm font-medium text-[#F2F0EB] hover:underline underline-offset-4"
                            >
                              {product.name}
                            </button>
                            <span className="font-mono-tabular shrink-0 text-xs text-[#B6B0A7]">
                              {formatInr(product.priceInr)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-[#B8B2A8]">
                            {reason}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'builder' && (
            <OutfitBuilder
              products={publishedProducts}
              preferences={preferences}
              onAddToBag={onAddToBag}
              onOpenProduct={onOpenProduct}
            />
          )}

          {activeTab === 'profile' && (
            <div className="max-w-3xl">
              <StylePreferencesSection
                preferences={preferences}
                onSave={onSavePreferences}
                persistenceNote={persistenceNote}
              />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

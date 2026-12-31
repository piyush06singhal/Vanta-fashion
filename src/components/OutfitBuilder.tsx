import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { GarmentSize, Product, StylePreferences } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';
import {
  OUTFIT_SLOTS,
  OutfitSlotKey,
  getDeterministicComplements,
  getFirstAvailableVariant,
  getOutfitSlotForProduct,
  getVariantStockCount,
} from '../utils/recommendations';
import { AiClientError, requestAiOutfitSuggestions } from '../lib/aiClient';

interface SelectedSlotEntry {
  productId: string;
  colorId: string;
  size: GarmentSize;
}

interface OutfitBuilderProps {
  products: Product[];
  preferences: StylePreferences;
  onAddToBag: (product: Product, colorId: string, size: GarmentSize) => void;
  onOpenProduct: (product: Product, colorId?: string) => void;
}

export function OutfitBuilder({
  products,
  preferences,
  onAddToBag,
  onOpenProduct,
}: OutfitBuilderProps) {
  const publishedProducts = useMemo(
    () => products.filter((p) => (p.status ?? 'published') === 'published'),
    [products]
  );

  const [slots, setSlots] = useState<Partial<Record<OutfitSlotKey, SelectedSlotEntry>>>(() => {
    const initial: Partial<Record<OutfitSlotKey, SelectedSlotEntry>> = {};
    const firstOuter = publishedProducts.find((p) => p.category === 'outerwear');
    const firstBottom = publishedProducts.find((p) => p.category === 'trousers');
    const firstFootwear = publishedProducts.find((p) => p.category === 'footwear');
    if (firstOuter) {
      const v = getFirstAvailableVariant(firstOuter);
      initial.outerwear = { productId: firstOuter.id, colorId: v.colorId, size: v.size };
    }
    if (firstBottom) {
      const v = getFirstAvailableVariant(firstBottom);
      initial.bottom = { productId: firstBottom.id, colorId: v.colorId, size: v.size };
    }
    if (firstFootwear) {
      const v = getFirstAvailableVariant(firstFootwear);
      initial.footwear = { productId: firstFootwear.id, colorId: v.colorId, size: v.size };
    }
    return initial;
  });

  const [pickerSlot, setPickerSlot] = useState<OutfitSlotKey | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestSource, setSuggestSource] = useState<'ai' | 'catalog' | null>(null);
  const [suggestSummary, setSuggestSummary] = useState<string | null>(null);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<
    { productId: string; role: string; reason: string }[]
  >([]);

  const selectedEntries = useMemo(() => {
    return OUTFIT_SLOTS.map((slot) => {
      const sel = slots[slot.key];
      if (!sel) return null;
      const product = publishedProducts.find((p) => p.id === sel.productId);
      if (!product) return null;
      const color = product.colors.find((c) => c.id === sel.colorId) ?? product.colors[0];
      const stock = getVariantStockCount(product, color.id, sel.size);
      const inStock = stock === null ? true : stock > 0;
      return { slot, sel, product, color, stock, inStock };
    }).filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [slots, publishedProducts]);

  const combinedTotalInr = useMemo(
    () => selectedEntries.reduce((sum, entry) => sum + entry.product.priceInr, 0),
    [selectedEntries]
  );

  const hasUnavailableSelection = selectedEntries.some((entry) => !entry.inStock);

  const assignProduct = (product: Product, targetSlot?: OutfitSlotKey) => {
    const slotKey = targetSlot ?? getOutfitSlotForProduct(product);
    const v = getFirstAvailableVariant(product);
    setSlots((prev) => ({
      ...prev,
      [slotKey]: { productId: product.id, colorId: v.colorId, size: v.size },
    }));
    setPickerSlot(null);
    setAddedFeedback(false);
  };

  const removeSlot = (slotKey: OutfitSlotKey) => {
    setSlots((prev) => {
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });
    setAddedFeedback(false);
  };

  const updateVariant = (
    slotKey: OutfitSlotKey,
    patch: Partial<{ colorId: string; size: GarmentSize }>
  ) => {
    setSlots((prev) => {
      const current = prev[slotKey];
      if (!current) return prev;
      return { ...prev, [slotKey]: { ...current, ...patch } };
    });
    setAddedFeedback(false);
  };

  const handleAddOutfitToBag = () => {
    const addable = selectedEntries.filter((entry) => entry.inStock);
    if (addable.length === 0) return;
    for (const entry of addable) {
      onAddToBag(entry.product, entry.color.id, entry.sel.size);
    }
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 3200);
  };

  const handleSuggestComplements = async () => {
    const selectedIds = selectedEntries.map((e) => e.product.id);
    setSuggestLoading(true);
    setSuggestError(null);
    try {
      const res = await requestAiOutfitSuggestions({
        selectedProductIds: selectedIds,
        products: publishedProducts,
        preferences,
      });
      setSuggestions(res.suggestions);
      setSuggestSummary(res.summary);
      if (res.fallbackUsed) {
        setSuggestSource('catalog');
        setSuggestError(res.notice || 'Showing rule-based pairing suggestions while Gemini AI is unavailable.');
      } else {
        setSuggestSource('ai');
      }
    } catch (err) {
      const msg =
        err instanceof AiClientError
          ? err.message
          : 'AI complement suggestions are unavailable right now.';
      setSuggestError(msg);
      // Graceful non-AI catalog pairing fallback clearly labeled as catalog-based
      const fallback = getDeterministicComplements(
        selectedIds,
        publishedProducts,
        preferences,
        3
      );
      setSuggestions(fallback);
      setSuggestSummary(
        'Showing catalog-based complementary pieces while AI styling is unavailable.'
      );
      setSuggestSource('catalog');
    } finally {
      setSuggestLoading(false);
    }
  };

  const slotCandidates = useMemo(() => {
    if (!pickerSlot) return [];
    const slotDef = OUTFIT_SLOTS.find((s) => s.key === pickerSlot);
    if (!slotDef) return [];
    return publishedProducts.filter((p) => slotDef.categories.includes(p.category));
  }, [pickerSlot, publishedProducts]);

  return (
    <div className="space-y-12">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-6 border-b border-[#F2F0EB]/14 pb-6 md:flex-row md:items-end">
        <div>
          <div className="text-[11px] uppercase tracking-[0.22em] text-[#B8B2A8]">
            Modular Look Assembly
          </div>
          <h2 className="mt-2 font-display text-3xl font-semibold uppercase tracking-[0.04em] text-[#F2F0EB] md:text-4xl">
            Outfit Builder
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#B6B0A7]">
            Pair silhouettes across outerwear, tops, trousers, footwear, and accessories. Verify
            colourways, sizes, and live availability before adding your look to the bag.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSuggestComplements()}
          disabled={suggestLoading}
          className="inline-flex shrink-0 items-center justify-center gap-2 border border-[#F2F0EB]/40 px-5 py-3 text-[11px] uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808] disabled:opacity-50"
        >
          {suggestLoading ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>{suggestLoading ? 'Analyzing...' : 'Suggest Complementary Pieces'}</span>
        </button>
      </div>

      {/* Main Layout: 5 slots + summary */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3 lg:col-span-8">
          {OUTFIT_SLOTS.map((slotDef) => {
            const entry = selectedEntries.find((e) => e.slot.key === slotDef.key);
            return (
              <div
                key={slotDef.key}
                className="flex flex-col border border-[#F2F0EB]/18 bg-[#131312]"
              >
                <div className="flex items-center justify-between border-b border-[#F2F0EB]/12 px-4 py-3">
                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB]">
                      {slotDef.label}
                    </div>
                    <div className="text-[10px] uppercase tracking-[0.12em] text-[#B8B2A8]">
                      {slotDef.subtitle}
                    </div>
                  </div>
                  {entry && (
                    <button
                      type="button"
                      onClick={() => removeSlot(slotDef.key)}
                      aria-label={`Remove ${slotDef.label}`}
                      className="flex h-8 w-8 items-center justify-center text-[#B8B2A8] transition-colors hover:text-[#F2F0EB]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {entry ? (
                  <div className="flex flex-1 flex-col">
                    <div className="aspect-[3/4] w-full overflow-hidden bg-[#1A1A1A]">
                      <EditorialImage
                        src={entry.product.primaryImage}
                        alt={entry.product.name}
                        objectPosition={entry.product.primaryObjectPosition}
                        filterClass={entry.color.filterClass}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                      <div>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(entry.product, entry.color.id)}
                          className="group inline-flex items-start gap-1 text-left text-sm font-medium text-[#F2F0EB] hover:underline underline-offset-4"
                        >
                          <span>{entry.product.name}</span>
                          <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B8B2A8]" />
                        </button>
                        <div className="font-mono-tabular mt-1 text-xs text-[#C4BEB4]">
                          {formatInr(entry.product.priceInr)} · {entry.product.gsm}
                        </div>

                        {/* Colorway selector */}
                        <div className="mt-3">
                          <div className="text-[10px] uppercase tracking-[0.14em] text-[#B8B2A8]">
                            Colour: {entry.color.name}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {entry.product.colors.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => updateVariant(slotDef.key, { colorId: c.id })}
                                title={c.name}
                                aria-label={`Select ${c.name} colour for ${entry.product.name}`}
                                className={`flex h-7 w-7 items-center justify-center border transition-colors ${
                                  c.id === entry.color.id
                                    ? 'border-[#F2F0EB] ring-1 ring-[#F2F0EB]/40'
                                    : 'border-[#F2F0EB]/20 hover:border-[#F2F0EB]/60'
                                }`}
                              >
                                <span
                                  className="h-4 w-4 border border-[#F2F0EB]/20"
                                  style={{ backgroundColor: c.hex }}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Size selector */}
                        <div className="mt-3">
                          <div className="text-[10px] uppercase tracking-[0.14em] text-[#B8B2A8]">
                            Size
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {entry.product.sizes.map((size) => {
                              const qty = getVariantStockCount(entry.product, entry.color.id, size);
                              const oos = qty !== null && qty <= 0;
                              const active = entry.sel.size === size;
                              return (
                                <button
                                  key={size}
                                  type="button"
                                  onClick={() => updateVariant(slotDef.key, { size })}
                                  className={`min-w-[38px] h-8 border px-2 text-[11px] font-medium transition-colors ${
                                    active
                                      ? 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808]'
                                      : oos
                                      ? 'border-[#F2F0EB]/15 bg-[#F2F0EB]/5 text-[#A39D94] line-through'
                                      : 'border-[#F2F0EB]/24 text-[#C4BEB4] hover:border-[#F2F0EB]/65 hover:text-[#F2F0EB]'
                                  }`}
                                >
                                  {size}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {!entry.inStock && (
                          <div className="mt-2.5 text-[10px] uppercase tracking-[0.14em] text-[#F28B82]">
                            Selected variant out of stock
                          </div>
                        )}
                        {entry.inStock && entry.stock !== null && entry.stock <= (entry.product.lowStockThreshold ?? 5) && (
                          <div className="mt-2.5 text-[10px] uppercase tracking-[0.14em] text-[#D7B36A]">
                            Only {entry.stock} left in this size
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setPickerSlot(slotDef.key)}
                        className="w-full border border-[#F2F0EB]/22 py-2 text-[10px] uppercase tracking-[0.16em] text-[#B6B0A7] transition-colors hover:border-[#F2F0EB] hover:text-[#F2F0EB]"
                      >
                        Replace Piece
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPickerSlot(slotDef.key)}
                    className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center text-[#B8B2A8] transition-colors hover:bg-[#F2F0EB]/6 hover:text-[#F2F0EB]"
                  >
                    <Plus className="h-6 w-6 stroke-[1.3]" />
                    <span className="text-[11px] uppercase tracking-[0.18em]">
                      Select {slotDef.label}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Look Summary Column */}
        <div className="flex flex-col justify-between border border-[#F2F0EB]/18 bg-[#131312] p-6 lg:col-span-4">
          <div className="space-y-6">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                Look Summary
              </div>
              <div className="mt-2 flex items-baseline justify-between border-b border-[#F2F0EB]/16 pb-4">
                <span className="text-sm text-[#C4BEB4]">
                  {selectedEntries.length} piece{selectedEntries.length === 1 ? '' : 's'} selected
                </span>
                <span className="font-mono-tabular text-2xl font-medium text-[#F2F0EB]">
                  {formatInr(combinedTotalInr)}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {selectedEntries.length === 0 ? (
                <p className="text-xs leading-relaxed text-[#B8B2A8]">
                  Add outerwear, a top, trousers, footwear, or an accessory from Archive 04 to
                  preview your complete look.
                </p>
              ) : (
                selectedEntries.map((entry) => (
                  <div
                    key={entry.slot.key}
                    className="flex items-start justify-between gap-3 border-b border-[#F2F0EB]/10 pb-3 text-xs"
                  >
                    <div>
                      <div className="text-[#F2F0EB]">{entry.product.name}</div>
                      <div className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-[#B8B2A8]">
                        {entry.color.name} · Size {entry.sel.size}
                        {!entry.inStock ? ' · Out of stock' : ''}
                      </div>
                    </div>
                    <span className="font-mono-tabular shrink-0 text-[#C4BEB4]">
                      {formatInr(entry.product.priceInr)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-[#F2F0EB]/12 pt-4 text-[11px] leading-relaxed text-[#B8B2A8]">
              Build a full head-to-toe Archive 04 uniform across all five slots — outerwear,
              tops, trousers, footwear, and accessories.
            </div>
          </div>

          <div className="mt-8 space-y-3">
            {hasUnavailableSelection && (
              <div className="flex items-start gap-2 border border-[#F28B82]/45 bg-[#F28B82]/10 p-3 text-[11px] text-[#F2F0EB]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F28B82]" />
                <span>
                  One or more selected variants are out of stock. Choose another size or
                  colourway to include it.
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleAddOutfitToBag}
              disabled={selectedEntries.filter((e) => e.inStock).length === 0}
              className="flex w-full items-center justify-center gap-2 border border-[#F2F0EB] bg-[#F2F0EB] py-3.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-transparent hover:text-[#F2F0EB] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {addedFeedback ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Added Look to Bag</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>
                    Add {selectedEntries.filter((e) => e.inStock).length} Available{' '}
                    {selectedEntries.filter((e) => e.inStock).length === 1 ? 'Piece' : 'Pieces'} to Bag
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Category Slot Picker Drawer / Inline Grid */}
      {pickerSlot && (
        <div className="border border-[#F2F0EB]/22 bg-[#0E0E0E] p-6">
          <div className="mb-5 flex items-center justify-between border-b border-[#F2F0EB]/12 pb-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#B8B2A8]">
                Choose Archive 04 Piece
              </div>
              <div className="mt-1 font-display text-xl uppercase text-[#F2F0EB]">
                {OUTFIT_SLOTS.find((s) => s.key === pickerSlot)?.label}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPickerSlot(null)}
              className="text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7] hover:text-[#F2F0EB]"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {slotCandidates.map((product) => {
              const selected = slots[pickerSlot]?.productId === product.id;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => assignProduct(product, pickerSlot)}
                  className={`group flex flex-col border text-left transition-colors ${
                    selected
                      ? 'border-[#F2F0EB] bg-[#F2F0EB]/8'
                      : 'border-[#F2F0EB]/14 hover:border-[#F2F0EB]/50'
                  }`}
                >
                  <div className="aspect-[3/4] w-full overflow-hidden bg-[#1A1A1A]">
                    <EditorialImage
                      src={product.primaryImage}
                      alt={product.name}
                      objectPosition={product.primaryObjectPosition}
                      className="h-full w-full"
                      imgClassName="group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-3.5">
                    <div className="text-sm font-medium text-[#F2F0EB]">{product.name}</div>
                    <div className="font-mono-tabular mt-1 text-xs text-[#B6B0A7]">
                      {formatInr(product.priceInr)} · {product.gsm}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Complementary Suggestions Output */}
      {(suggestError || suggestions.length > 0) && (
        <div className="space-y-5 border-t border-[#F2F0EB]/14 pt-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                {suggestSource === 'ai'
                  ? 'Gemini Stylist Suggestion'
                  : 'Catalog Pairing Fallback'}
              </div>
              {suggestSummary && (
                <p className="mt-1.5 max-w-2xl text-sm text-[#C4BEB4]">{suggestSummary}</p>
              )}
            </div>
          </div>

          {suggestError && (
            <div className="flex items-start gap-2.5 border border-[#D7B36A]/40 bg-[#D7B36A]/8 px-4 py-3 text-xs text-[#F2F0EB]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D7B36A]" />
              <span>{suggestError}</span>
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {suggestions.map((s) => {
                const product = publishedProducts.find((p) => p.id === s.productId);
                if (!product) return null;
                return (
                  <div
                    key={s.productId}
                    className="flex flex-col border border-[#F2F0EB]/18 bg-[#131312]"
                  >
                    <div className="aspect-[4/5] w-full overflow-hidden bg-[#1A1A1A]">
                      <EditorialImage
                        src={product.primaryImage}
                        alt={product.name}
                        objectPosition={product.primaryObjectPosition}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                      <div>
                        <div className="text-[10px] uppercase tracking-[0.16em] text-[#B8B2A8]">
                          {s.role}
                        </div>
                        <div className="mt-1 text-sm font-medium text-[#F2F0EB]">
                          {product.name}
                        </div>
                        <div className="font-mono-tabular mt-0.5 text-xs text-[#B6B0A7]">
                          {formatInr(product.priceInr)}
                        </div>
                        <p className="mt-2.5 text-xs leading-relaxed text-[#B6B0A7]">
                          {s.reason}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => assignProduct(product)}
                        className="w-full border border-[#F2F0EB]/35 py-2.5 text-[10px] uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808]"
                      >
                        Add to Outfit
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { FormEvent, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Heart, Minus, Plus, Trash2 } from 'lucide-react';
import { BagItem, Product, PromotionRecord, StoreSettings } from '../types';
import { formatInr } from '../data/catalog';
import { lookupPromotionCode } from '../lib/adminStore';
import {
  FREE_SHIPPING_THRESHOLD,
  computeBagSummary,
  validatePromotionRecord,
} from '../utils/commerce';
import { getVariantStockCount } from '../utils/recommendations';
import { EditorialImage } from './EditorialImage';

interface BagPageProps {
  items: BagItem[];
  products: Product[];
  wishlistIds: string[];
  settings?: StoreSettings;
  appliedPromo?: PromotionRecord | null;
  isNewCustomer?: boolean;
  isSignedIn?: boolean;
  recoveryNotice?: string | null;
  onApplyPromo?: (promo: PromotionRecord | null) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onMoveToWishlist: (item: BagItem, product: Product) => void;
  onOpenProduct: (product: Product, colorId?: string) => void;
  onProceedToCheckout: () => void;
  onContinueShopping: () => void;
}

export function BagPage({
  items,
  products,
  wishlistIds,
  settings,
  appliedPromo = null,
  isNewCustomer = true,
  isSignedIn = false,
  recoveryNotice = null,
  onApplyPromo,
  onUpdateQty,
  onRemoveItem,
  onMoveToWishlist,
  onOpenProduct,
  onProceedToCheckout,
  onContinueShopping,
}: BagPageProps) {
  const [promoInput, setPromoInput] = useState(appliedPromo?.code ?? '');
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState<{
    type: 'error' | 'info' | 'success';
    message: string;
  } | null>(
    appliedPromo
      ? {
          type: 'success',
          message: `Code ${appliedPromo.code} applied.`,
        }
      : null
  );

  const summary = computeBagSummary(items, products, 'standard', 0, {
    appliedPromo,
    isNewCustomer,
    freeShippingThresholdInr: settings?.freeShippingThresholdInr ?? FREE_SHIPPING_THRESHOLD,
    standardShippingInr: settings?.standardShippingInr,
    expressShippingInr: settings?.expressShippingInr,
  });

  const handlePromoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const raw = promoInput.trim().toUpperCase();
    if (!raw) {
      onApplyPromo?.(null);
      setPromoFeedback({ type: 'error', message: 'Enter a promotional code to validate.' });
      return;
    }
    setPromoBusy(true);
    try {
      const record = await lookupPromotionCode(raw);
      const check = validatePromotionRecord(record, summary.subtotalInr, {
        enrichedItems: summary.enrichedItems,
        isNewCustomer,
        hasOtherDiscount: false,
      });
      if (check.valid && record) {
        onApplyPromo?.(record);
        setPromoFeedback({ type: 'success', message: check.message });
      } else {
        onApplyPromo?.(null);
        setPromoFeedback({ type: 'error', message: check.message });
      }
    } finally {
      setPromoBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F0EB] text-[#111111]">
      {/* Dark Editorial Masthead */}
      <section className="bg-[#080808] pt-24 pb-12 text-[#F2F0EB] md:pt-32 md:pb-16">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F0EB]/14 pb-6">
            <button
              type="button"
              onClick={onContinueShopping}
              className="inline-flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Continue Shopping</span>
            </button>

          </div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8 flex flex-col justify-between gap-4 md:flex-row md:items-end"
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]">
                Shopping Bag
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.8rem,6vw,5.4rem)] font-bold uppercase leading-[0.88] tracking-[0.01em] text-[#F2F0EB]">
                Your Selection.
              </h1>
            </div>
            <p className="font-mono-tabular text-xs uppercase tracking-[0.18em] text-[#B6B0A7]">
              {summary.totalUnits} {summary.totalUnits === 1 ? 'Piece' : 'Pieces'}
              {summary.totalUnits > 0 ? ` · ${formatInr(summary.subtotalInr)}` : ''}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Main Content */}
      <section className="mx-auto w-full max-w-[1600px] px-5 py-12 md:px-10 md:py-16 lg:px-12">
        {recoveryNotice && (
          <div className="mb-8 border border-[#111111]/20 bg-[#EAE6DE] px-5 py-3.5 text-xs text-[#111111]">
            {recoveryNotice}
          </div>
        )}
        {summary.enrichedItems.length === 0 ? (
          <div className="border-t border-b border-[#111111]/15 py-20 md:py-28">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#595651]">
              Empty Bag
            </p>
            <h2 className="mt-4 max-w-xl font-display text-[clamp(2.4rem,5vw,4.2rem)] font-bold uppercase leading-[0.9] text-[#111111]">
              Your uniform is currently empty.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#595651]">
              Explore Archive 04 outerwear, 520 GSM fleece, essential jersey, wide-leg trousers, footwear, and accessories.{' '}
              {isSignedIn
                ? 'Pieces added to your bag sync securely to your VANTA account.'
                : 'Pieces added to your bag remain saved on this device until you sign in.'}
            </p>
            <button
              type="button"
              onClick={onContinueShopping}
              className="mt-9 inline-flex h-12 items-center gap-3 bg-[#111111] px-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
            >
              <span>Explore Collection</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
            {/* Left: Bag Items */}
            <div className="lg:col-span-8">
              {/* Shipping Threshold Meter */}
              <div className="border-b border-[#111111]/14 pb-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-[0.16em]">
                  <span className="font-medium text-[#111111]">
                    {summary.remainingForFreeShipping === 0
                      ? 'Complimentary standard shipping unlocked'
                      : `Add ${formatInr(summary.remainingForFreeShipping)} for complimentary standard shipping`}
                  </span>
                  <span className="font-mono-tabular text-[#595651]">
                    Threshold {formatInr(settings?.freeShippingThresholdInr ?? FREE_SHIPPING_THRESHOLD)}
                  </span>
                </div>
                <div className="mt-3 h-[2px] w-full bg-[#111111]/12">
                  <div
                    className="h-full bg-[#111111] transition-all duration-300"
                    style={{ width: `${summary.freeShippingProgressPct}%` }}
                  />
                </div>
              </div>

              {/* Column Headers (Desktop) */}
              <div className="hidden grid-cols-12 border-b border-[#111111]/14 py-3.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651] md:grid">
                <div className="col-span-6">Garment</div>
                <div className="col-span-3">Quantity</div>
                <div className="col-span-3 text-right">Line Total</div>
              </div>

              {/* Items List */}
              <div className="divide-y divide-[#111111]/14 border-b border-[#111111]/14">
                {summary.enrichedItems.map(({ item, product, color, lineTotalInr }) => {
                  const isSaved = wishlistIds.includes(product.id);
                  return (
                    <article
                      key={item.key}
                      className="grid grid-cols-1 gap-6 py-7 md:grid-cols-12 md:items-start md:gap-4"
                    >
                      {/* Thumbnail & Metadata */}
                      <div className="flex gap-5 md:col-span-6">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product, color.id)}
                          className="group h-36 w-28 shrink-0 overflow-hidden bg-[#DDD9D0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
                          aria-label={`View ${product.name}`}
                        >
                          <EditorialImage
                            src={product.primaryImage}
                            alt={product.name}
                            objectPosition={product.primaryObjectPosition}
                            filterClass={color.filterClass}
                            className="h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                          />
                        </button>

                        <div className="flex flex-1 flex-col justify-between">
                          <div>
                            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                              {product.sku}
                            </p>
                            <button
                              type="button"
                              onClick={() => onOpenProduct(product, color.id)}
                              className="mt-1 text-left font-display text-2xl font-bold uppercase leading-[0.95] tracking-[0.02em] text-[#111111] transition-opacity hover:opacity-65"
                            >
                              {product.name}
                            </button>

                            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#3B3935]">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="inline-block h-2.5 w-2.5 border border-[#111111]/25"
                                  style={{ backgroundColor: color.hex }}
                                  aria-hidden="true"
                                />
                                <span>{color.name}</span>
                              </span>
                              <span>Size {item.size}</span>
                            </div>

                            <p className="font-mono-tabular mt-2 text-xs text-[#595651]">
                              Unit: {formatInr(product.priceInr)}
                            </p>
                          </div>

                          {/* Row Actions */}
                          <div className="mt-4 flex flex-wrap items-center gap-5">
                            <button
                              type="button"
                              onClick={() => onMoveToWishlist(item, product)}
                              className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#595651] transition-colors hover:text-[#111111]"
                            >
                              <Heart
                                className={`h-3 w-3 ${isSaved ? 'fill-[#111111] text-[#111111]' : ''}`}
                              />
                              <span>{isSaved ? 'Saved — Remove' : 'Move to Wishlist'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.key)}
                              className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#595651] transition-colors hover:text-[#111111]"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Quantity Stepper */}
                      <div className="flex flex-col items-end justify-between gap-2 md:col-span-3 md:items-start md:pt-1">
                        <div className="flex w-full items-center justify-between md:w-auto">
                          <span className="text-[10px] uppercase tracking-[0.16em] text-[#595651] md:hidden">
                            Quantity
                          </span>
                          <div className="inline-flex items-center border border-[#111111]/25">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, -1)}
                              disabled={item.quantity <= 1}
                              aria-label={`Decrease quantity for ${product.name}`}
                              className="flex h-10 w-10 items-center justify-center text-[#111111] transition-colors hover:bg-[#111111]/8 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="font-mono-tabular w-10 text-center text-xs font-medium text-[#111111]">
                              {item.quantity}
                            </span>
                            {(() => {
                              const maxStock = getVariantStockCount(product, item.colorId, item.size);
                              const atMax = maxStock !== null && item.quantity >= maxStock;
                              return (
                                <button
                                  type="button"
                                  disabled={atMax}
                                  onClick={() => onUpdateQty(item.key, 1)}
                                  aria-label={
                                    atMax
                                      ? `Maximum stock (${maxStock}) reached for ${product.name}`
                                      : `Increase quantity for ${product.name}`
                                  }
                                  className="flex h-10 w-10 items-center justify-center text-[#111111] transition-colors hover:bg-[#111111]/8 disabled:cursor-not-allowed disabled:opacity-30"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              );
                            })()}
                          </div>
                        </div>
                        {(() => {
                          const maxStock = getVariantStockCount(product, item.colorId, item.size);
                          if (maxStock !== null && item.quantity >= maxStock) {
                            return (
                              <span className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#595651]">
                                Max stock ({maxStock})
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>

                      {/* Line Total */}
                      <div className="flex items-baseline justify-between md:col-span-3 md:justify-end md:pt-2">
                        <span className="text-[10px] uppercase tracking-[0.16em] text-[#595651] md:hidden">
                          Line Total
                        </span>
                        <span className="font-mono-tabular text-sm font-semibold text-[#111111]">
                          {formatInr(lineTotalInr)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Continue Shopping Link */}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={onContinueShopping}
                  className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#111111] underline underline-offset-4 transition-opacity hover:opacity-65"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Continue Shopping</span>
                </button>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#595651]">
                  India / INR · Inclusive of applicable taxes (estimate)
                </p>
              </div>
            </div>

            {/* Right: Sticky Summary */}
            <aside className="lg:col-span-4">
              <div className="border border-[#111111]/16 bg-[#EAE6DE] p-6 md:p-8 lg:sticky lg:top-28">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
                  Order Summary
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold uppercase leading-none text-[#111111]">
                  Bag Totals
                </h2>

                <dl className="mt-6 space-y-3 border-t border-b border-[#111111]/14 py-5 text-sm">
                  <div className="flex items-center justify-between text-[#3B3935]">
                    <dt>
                      Subtotal ({summary.totalUnits}{' '}
                      {summary.totalUnits === 1 ? 'piece' : 'pieces'})
                    </dt>
                    <dd className="font-mono-tabular text-[#111111]">
                      {formatInr(summary.subtotalInr)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-[#3B3935]">
                    <dt>Estimated Shipping</dt>
                    <dd className="font-mono-tabular text-[#111111]">
                      {summary.shippingInr === 0
                        ? 'Complimentary'
                        : formatInr(summary.shippingInr)}
                    </dd>
                  </div>
                  {summary.discountInr > 0 && appliedPromo && (
                    <div className="flex items-center justify-between text-[#1F5A34]">
                      <dt>Promo ({appliedPromo.code})</dt>
                      <dd className="font-mono-tabular">
                        −{formatInr(summary.discountInr)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-[#111111]/12 pt-4 text-base font-semibold text-[#111111]">
                    <dt>Estimated Total</dt>
                    <dd className="font-mono-tabular">
                      {formatInr(summary.grandTotalInr)}
                    </dd>
                  </div>
                </dl>

                {/* Promotional Code Validation Interface */}
                <form onSubmit={(e) => void handlePromoSubmit(e)} className="mt-6">
                  <label
                    htmlFor="vanta-promo-code"
                    className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                  >
                    Promotional Code
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="vanta-promo-code"
                      type="text"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value);
                        if (promoFeedback) setPromoFeedback(null);
                      }}
                      placeholder="Enter code"
                      className="min-w-0 flex-1 border-b border-[#111111]/35 bg-transparent py-2 text-xs uppercase tracking-[0.14em] text-[#111111] placeholder-[#595651]/70 outline-none focus:border-[#111111]"
                    />
                    <button
                      type="submit"
                      disabled={promoBusy}
                      className="shrink-0 border border-[#111111]/30 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-50"
                    >
                      {promoBusy ? 'Checking…' : 'Apply'}
                    </button>
                  </div>
                  {promoFeedback ? (
                    <p
                      role="status"
                      className={`mt-2.5 text-xs leading-relaxed ${
                        promoFeedback.type === 'success'
                          ? 'text-[#1F5A34]'
                          : 'text-[#6A2E2A]'
                      }`}
                    >
                      {promoFeedback.message}
                    </p>
                  ) : (
                    <p className="mt-2 text-[11px] leading-relaxed text-[#595651]">
                      Codes are verified against active VANTA promotions in Firestore.
                    </p>
                  )}
                  {appliedPromo && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyPromo?.(null);
                        setPromoInput('');
                        setPromoFeedback({ type: 'info', message: 'Promotional code removed.' });
                      }}
                      className="mt-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#595651] underline underline-offset-4 hover:text-[#111111]"
                    >
                      Remove {appliedPromo.code}
                    </button>
                  )}
                </form>

                <button
                  type="button"
                  onClick={onProceedToCheckout}
                  className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2.5 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <p className="mt-3 text-center text-[10px] uppercase tracking-[0.14em] text-[#595651]">
                  Pricing, stock & promos verified server-side at checkout
                </p>
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}

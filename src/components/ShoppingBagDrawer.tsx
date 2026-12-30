import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, Trash2, X } from 'lucide-react';
import { BagItem, Product, StoreSettings } from '../types';
import { formatInr } from '../data/catalog';
import { FREE_SHIPPING_THRESHOLD, computeBagSummary } from '../utils/commerce';
import { getVariantStockCount } from '../utils/recommendations';
import { EditorialImage } from './EditorialImage';

interface ShoppingBagDrawerProps {
  open: boolean;
  items: BagItem[];
  products: Product[];
  settings?: StoreSettings;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onOpenBagPage: () => void;
  onOpenCheckout: () => void;
  onOpenProduct: (product: Product, colorId?: string) => void;
  onBrowseArchive: () => void;
}

export function ShoppingBagDrawer({
  open,
  items,
  products,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOpenBagPage,
  onOpenCheckout,
  onOpenProduct,
  onBrowseArchive,
}: ShoppingBagDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const {
    enrichedItems,
    totalUnits,
    subtotalInr: subtotal,
    shippingInr: shippingFee,
    grandTotalInr: grandTotal,
    remainingForFreeShipping: remainingForFree,
    freeShippingProgressPct: progressPct,
  } = computeBagSummary(items, products, 'standard', 0, {
    freeShippingThresholdInr: settings?.freeShippingThresholdInr ?? FREE_SHIPPING_THRESHOLD,
    standardShippingInr: settings?.standardShippingInr,
    expressShippingInr: settings?.expressShippingInr,
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 flex justify-end bg-[#080808]/75 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[460px] flex-col border-l border-[#F2F0EB]/18 bg-[#131312] text-[#F2F0EB] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#F2F0EB]/14 px-6 py-5">
              <div className="flex items-baseline gap-3">
                <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em]">
                  Shopping Bag
                </h2>
                <span className="font-mono-tabular text-xs text-[#B6B0A7]">
                  [{totalUnits}]
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shopping bag"
                className="flex h-11 w-11 items-center justify-center text-[#F2F0EB] transition-opacity hover:opacity-65"
              >
                <X className="h-5 w-5 stroke-[1.5]" />
              </button>
            </div>

            {/* Free Shipping Progress */}
            {enrichedItems.length > 0 && (
              <div className="border-b border-[#F2F0EB]/10 px-6 py-3.5">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#B6B0A7]">
                  {remainingForFree === 0
                    ? 'Complimentary standard shipping unlocked'
                    : `Add ${formatInr(remainingForFree)} for free standard shipping`}
                </p>
                <div className="mt-2 h-[2px] w-full bg-[#F2F0EB]/14">
                  <div
                    className="h-full bg-[#F2F0EB] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {enrichedItems.length === 0 ? (
                <div className="flex h-full flex-col items-start justify-center py-12">
                  <span className="text-[11px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                    Bag Empty
                  </span>
                  <h3 className="mt-3 font-display text-4xl font-bold uppercase leading-[0.95] text-[#F2F0EB]">
                    Your uniform awaits.
                  </h3>
                  <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#B6B0A7]">
                    Explore Archive 04 outerwear, 520 GSM fleece, trousers, footwear, and accessories.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBrowseArchive();
                    }}
                    className="mt-8 inline-flex h-12 items-center gap-3 bg-[#F2F0EB] px-7 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#B6B0A7]"
                  >
                    <span>Explore Collection</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#F2F0EB]/12">
                  {enrichedItems.map(({ item, product, color }) => (
                    <div key={item.key} className="flex gap-4 py-5 first:pt-0">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenProduct(product, color.id);
                        }}
                        aria-label={`View ${product.name}`}
                        className="h-28 w-22 shrink-0 overflow-hidden border border-[#F2F0EB]/12 bg-[#1D1D1D] focus:outline-none"
                      >
                        <EditorialImage
                          src={product.primaryImage}
                          alt={product.name}
                          objectPosition={product.primaryObjectPosition}
                          filterClass={color.filterClass}
                          className="h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.04]"
                        />
                      </button>

                      <div className="flex flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenProduct(product, color.id);
                              }}
                              className="text-left text-sm font-semibold leading-snug text-[#F2F0EB] transition-opacity hover:opacity-75"
                            >
                              {product.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.key)}
                              aria-label={`Remove ${product.name}`}
                              className="flex h-9 w-9 shrink-0 items-center justify-center text-[#B8B2A8] transition-colors hover:text-[#F2F0EB]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-[#B6B0A7]">
                            {color.name} · Size {item.size}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between">
                          <div className="flex items-center border border-[#F2F0EB]/22">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, -1)}
                              aria-label="Decrease quantity"
                              className="flex h-10 w-10 items-center justify-center text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB]/10"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="font-mono-tabular w-9 text-center text-xs">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={(() => {
                                const maxStock = getVariantStockCount(product, item.colorId, item.size);
                                return maxStock !== null && item.quantity >= maxStock;
                              })()}
                              onClick={() => onUpdateQty(item.key, 1)}
                              aria-label="Increase quantity"
                              className="flex h-10 w-10 items-center justify-center text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB]/10 disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <span className="font-mono-tabular text-sm text-[#F2F0EB]">
                            {formatInr(product.priceInr * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Checkout Summary */}
            {enrichedItems.length > 0 && (
              <div className="border-t border-[#F2F0EB]/14 bg-[#0D0D0D] px-6 py-5">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-[#B6B0A7]">
                    <span>Subtotal</span>
                    <span className="font-mono-tabular text-[#F2F0EB]">{formatInr(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#B6B0A7]">
                    <span>Estimated Shipping (India)</span>
                    <span className="font-mono-tabular text-[#F2F0EB]">
                      {shippingFee === 0 ? 'Complimentary' : formatInr(shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#F2F0EB]/12 pt-3 text-sm font-semibold text-[#F2F0EB]">
                    <span>Estimated Total</span>
                    <span className="font-mono-tabular">{formatInr(grandTotal)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCheckout();
                  }}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 bg-[#F2F0EB] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#B6B0A7]"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBagPage();
                  }}
                  className="mt-2.5 inline-flex h-11 w-full items-center justify-center border border-[#F2F0EB]/24 text-[11px] font-medium uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:border-[#F2F0EB]/60"
                >
                  View Full Bag
                </button>
                <p className="mt-2.5 text-center text-[10px] uppercase tracking-[0.14em] text-[#B8B2A8]">
                  Preview checkout · No real payment is processed
                </p>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Minus, Plus, Trash2, X } from 'lucide-react';
import { BagItem, PreviewOrder, Product } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';

interface ShoppingBagDrawerProps {
  open: boolean;
  items: BagItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearAndConfirmOrder: (order: PreviewOrder) => void;
  onBrowseArchive: () => void;
}

const FREE_SHIPPING_THRESHOLD = 10000;

export function ShoppingBagDrawer({
  open,
  items,
  products,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearAndConfirmOrder,
  onBrowseArchive,
}: ShoppingBagDrawerProps) {
  const [confirmedOrder, setConfirmedOrder] = useState<PreviewOrder | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setConfirmedOrder(null);
    }
  }, [open]);

  const enrichedItems = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const color = product.colors.find((c) => c.id === item.colorId) ?? product.colors[0];
      return { item, product, color };
    })
    .filter((x): x is { item: BagItem; product: Product; color: Product['colors'][0] } => x !== null);

  const subtotal = enrichedItems.reduce(
    (sum, entry) => sum + entry.product.priceInr * entry.item.quantity,
    0
  );
  const totalUnits = enrichedItems.reduce((sum, entry) => sum + entry.item.quantity, 0);
  const shippingFee = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : 450;
  const grandTotal = subtotal + shippingFee;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progressPct = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);

  const handleReserveOrder = () => {
    const order: PreviewOrder = {
      orderRef: `VN-${Math.floor(100000 + Math.random() * 899999)}`,
      createdAt: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      itemsCount: totalUnits,
      totalInr: grandTotal,
    };
    setConfirmedOrder(order);
    onClearAndConfirmOrder(order);
  };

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
            className="flex h-full w-full max-w-[460px] flex-col bg-[#111111] text-[#F2F0EB]"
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
                className="flex h-10 w-10 items-center justify-center text-[#F2F0EB] transition-opacity hover:opacity-65"
              >
                <X className="h-5 w-5 stroke-[1.5]" />
              </button>
            </div>

            {/* Free Shipping Progress */}
            {!confirmedOrder && enrichedItems.length > 0 && (
              <div className="border-b border-[#F2F0EB]/10 px-6 py-3.5">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#B6B0A7]">
                  {remainingForFree === 0
                    ? 'Complimentary express shipping unlocked'
                    : `Add ${formatInr(remainingForFree)} for free express shipping`}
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
              {confirmedOrder ? (
                <div className="flex h-full flex-col items-start justify-center py-10">
                  <span className="flex h-10 w-10 items-center justify-center bg-[#F2F0EB] text-[#080808]">
                    <Check className="h-5 w-5 stroke-[2]" />
                  </span>
                  <h3 className="mt-6 font-display text-4xl font-bold uppercase leading-[0.95] text-[#F2F0EB]">
                    Reservation Recorded
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#B6B0A7]">
                    Preview reference <span className="font-mono-tabular text-[#F2F0EB]">{confirmedOrder.orderRef}</span> has been saved locally to your studio session. Payment gateways are intentionally disabled in Phase 1.
                  </p>
                  <div className="mt-6 w-full space-y-2 border-t border-b border-[#F2F0EB]/14 py-4 text-xs uppercase tracking-[0.16em]">
                    <div className="flex justify-between text-[#B6B0A7]">
                      <span>Date</span>
                      <span className="font-mono-tabular text-[#F2F0EB]">{confirmedOrder.createdAt}</span>
                    </div>
                    <div className="flex justify-between text-[#B6B0A7]">
                      <span>Pieces</span>
                      <span className="font-mono-tabular text-[#F2F0EB]">{confirmedOrder.itemsCount}</span>
                    </div>
                    <div className="flex justify-between text-[#B6B0A7]">
                      <span>Total (INR)</span>
                      <span className="font-mono-tabular text-[#F2F0EB]">{formatInr(confirmedOrder.totalInr)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-8 h-12 w-full bg-[#F2F0EB] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#B6B0A7]"
                  >
                    Return to Editorial
                  </button>
                </div>
              ) : enrichedItems.length === 0 ? (
                <div className="flex h-full flex-col items-start justify-center py-12">
                  <span className="text-[11px] uppercase tracking-[0.2em] text-[#898989]">
                    Bag Empty
                  </span>
                  <h3 className="mt-3 font-display text-4xl font-bold uppercase leading-[0.95] text-[#F2F0EB]">
                    Your uniform awaits.
                  </h3>
                  <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#B6B0A7]">
                    Explore Archive 04 outerwear, 520 GSM fleece, and wide-leg trousers.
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
                      <div className="h-28 w-22 shrink-0 overflow-hidden bg-[#1D1D1D]">
                        <EditorialImage
                          src={product.primaryImage}
                          alt={product.name}
                          objectPosition={product.primaryObjectPosition}
                          filterClass={color.filterClass}
                          className="h-full w-full"
                        />
                      </div>

                      <div className="flex flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-semibold leading-snug text-[#F2F0EB]">
                              {product.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.key)}
                              aria-label={`Remove ${product.name}`}
                              className="p-1 text-[#898989] transition-colors hover:text-[#F2F0EB]"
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
                              className="flex h-8 w-8 items-center justify-center text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB]/10"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="font-mono-tabular w-8 text-center text-xs">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, 1)}
                              aria-label="Increase quantity"
                              className="flex h-8 w-8 items-center justify-center text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB]/10"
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
            {!confirmedOrder && enrichedItems.length > 0 && (
              <div className="border-t border-[#F2F0EB]/14 bg-[#0D0D0D] px-6 py-5">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-[#B6B0A7]">
                    <span>Subtotal</span>
                    <span className="font-mono-tabular text-[#F2F0EB]">{formatInr(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#B6B0A7]">
                    <span>Express Shipping (India)</span>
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
                  onClick={handleReserveOrder}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 bg-[#F2F0EB] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#B6B0A7]"
                >
                  <span>Reserve Order Preview</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <p className="mt-2.5 text-center text-[10px] uppercase tracking-[0.14em] text-[#898989]">
                  Frontend preview · No payment is processed
                </p>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

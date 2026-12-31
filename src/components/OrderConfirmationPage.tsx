import { motion } from 'framer-motion';
import { ArrowRight, Check, Info } from 'lucide-react';
import { PreviewOrder } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';

interface OrderConfirmationPageProps {
  order: PreviewOrder | null;
  orderRef?: string;
  onContinueShopping: () => void;
  onOpenAccountOrders: () => void;
  onReportIssue?: (orderRef: string) => void;
}

export function OrderConfirmationPage({
  order,
  orderRef,
  onContinueShopping,
  onOpenAccountOrders,
  onReportIssue,
}: OrderConfirmationPageProps) {
  return (
    <div className="min-h-screen bg-[#F2F0EB] text-[#111111]">
      {/* Dark Masthead */}
      <section className="bg-[#080808] pt-24 pb-14 text-[#F2F0EB] md:pt-32 md:pb-18">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F0EB]/14 pb-6">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7]">
              {order?.razorpayPaymentId ||
              order?.paymentMethod === 'cod' ||
              order?.paymentStatusLabel === 'Gift Card Settled — Zero Balance Due'
                ? 'Order Confirmation'
                : 'Preview Confirmation'}
            </span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="mt-10 flex flex-col items-start gap-6 md:flex-row md:items-end md:justify-between"
          >
            <div>
              <span className="inline-flex h-11 w-11 items-center justify-center bg-[#F2F0EB] text-[#080808]">
                <Check className="h-5 w-5 stroke-[2]" />
              </span>
              <h1 className="mt-6 font-display text-[clamp(2.8rem,6vw,5.4rem)] font-bold uppercase leading-[0.88] text-[#F2F0EB]">
                {order
                  ? order.razorpayPaymentId ||
                    order.paymentMethod === 'cod' ||
                    order.paymentStatusLabel === 'Gift Card Settled — Zero Balance Due'
                    ? 'Order Confirmed.'
                    : 'Order Preview Recorded.'
                  : 'Order Not Found.'}
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#B6B0A7]">
                {order
                  ? `Reference ${order.orderRef} has been saved to your VANTA account on ${order.createdAt}.`
                  : orderRef
                    ? `We could not find a saved order matching reference "${orderRef}" in your account.`
                    : 'No recent order was found in your account.'}
              </p>
            </div>

            {order && (
              <div className="border border-[#F2F0EB]/22 px-6 py-4">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#B6B0A7]">
                  {order.razorpayPaymentId ||
                  order.paymentMethod === 'cod' ||
                  order.paymentStatusLabel === 'Gift Card Settled — Zero Balance Due'
                    ? 'Order Reference'
                    : 'Preview Reference'}
                </p>
                <p className="font-mono-tabular mt-1 text-xl font-medium tracking-[0.06em] text-[#F2F0EB]">
                  {order.orderRef}
                </p>
              </div>
            )}
          </motion.div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1600px] px-5 py-12 md:px-10 md:py-16 lg:px-12">
        {!order ? (
          <div className="border-t border-b border-[#111111]/15 py-16">
            <p className="max-w-md text-sm leading-relaxed text-[#595651]">
              Order records are saved securely to your VANTA account. Open your account orders to view previously recorded purchases or continue exploring Archive 04.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={onContinueShopping}
                className="inline-flex h-12 items-center gap-3 bg-[#111111] px-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
              >
                <span>Continue Shopping</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenAccountOrders}
                className="inline-flex h-12 items-center border border-[#111111]/30 px-7 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
              >
                View Saved Reservations
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Explicit Payment Status Banner */}
            <div className="flex items-start gap-3 border border-[#111111]/20 bg-[#EAE6DE] px-6 py-4 text-xs leading-relaxed text-[#2C2A27]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
              <div>
                <p className="font-semibold uppercase tracking-[0.16em] text-[#111111]">
                  {order.paymentStatusLabel ??
                    'Demonstration Order — Payment Not Processed'}
                </p>
                <p className="mt-1">
                  {order.razorpayPaymentId
                    ? 'Your payment has been verified via Razorpay and your order is recorded in your account.'
                    : order.paymentStatusLabel === 'Gift Card Settled — Zero Balance Due'
                      ? 'Your gift card balance covered the full order total and your order has been recorded in your account.'
                      : order.paymentMethod === 'cod'
                        ? 'Your Cash on Delivery order has been recorded in your account. Payment will be collected upon courier arrival.'
                        : 'This confirmation represents a preview checkout saved to your account. No real payment has been charged.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
              {/* Left: Order Metadata & Line Items */}
              <div className="space-y-10 lg:col-span-8">
                {/* Details Grid */}
                <div className="grid grid-cols-1 gap-8 border-t border-b border-[#111111]/15 py-8 sm:grid-cols-2 md:grid-cols-3">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#595651]">
                      Recipient & Contact
                    </p>
                    <div className="mt-3 space-y-1 text-sm text-[#111111]">
                      {order.customerName ? (
                        <p className="font-semibold">{order.customerName}</p>
                      ) : (
                        <p className="font-semibold">Studio Session Guest</p>
                      )}
                      {order.email && <p className="text-[#3B3935]">{order.email}</p>}
                      {order.phone && (
                        <p className="font-mono-tabular text-xs text-[#3B3935]">
                          {order.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#595651]">
                      Delivery Address
                    </p>
                    <div className="mt-3 space-y-1 text-sm text-[#3B3935]">
                      {order.shippingAddress ? (
                        <>
                          <p className="text-[#111111]">{order.shippingAddress.line1}</p>
                          {order.shippingAddress.line2 && (
                            <p>{order.shippingAddress.line2}</p>
                          )}
                          <p>
                            {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                            <span className="font-mono-tabular">
                              {order.shippingAddress.postalCode}
                            </span>
                          </p>
                          <p>{order.shippingAddress.country}</p>
                        </>
                      ) : (
                        <p>Recorded via quick bag reservation (no address supplied).</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#595651]">
                      Dispatch & Payment
                    </p>
                    <div className="mt-3 space-y-2 text-sm text-[#3B3935]">
                      <p>
                        <span className="font-medium text-[#111111]">
                          {order.deliveryLabel ?? 'Standard Courier (Estimate)'}
                        </span>
                        <br />
                        <span className="text-xs">
                          Est. {order.deliveryEstimate ?? '4–6 business days'}
                        </span>
                      </p>
                      <p>
                        <span className="font-medium text-[#111111]">
                          {order.paymentLabel ?? 'Payment Selection'}
                        </span>
                        <br />
                        <span className="text-[10px] uppercase tracking-[0.14em] text-[#595651]">
                          {order.razorpayPaymentId
                            ? 'Paid · Verified'
                            : order.paymentStatusLabel === 'Gift Card Settled — Zero Balance Due'
                              ? 'Gift Card Settled'
                              : order.paymentMethod === 'cod'
                                ? 'COD · Pay on Delivery'
                                : 'Unpaid / Preview Only'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Purchased Items */}
                <div>
                  <div className="flex items-baseline justify-between border-b border-[#111111]/14 pb-3">
                    <h2 className="font-display text-3xl font-bold uppercase leading-none text-[#111111]">
                      Items Recorded
                    </h2>
                    <span className="font-mono-tabular text-xs uppercase tracking-[0.16em] text-[#595651]">
                      {order.itemsCount} {order.itemsCount === 1 ? 'Piece' : 'Pieces'}
                    </span>
                  </div>

                  {order.items && order.items.length > 0 ? (
                    <div className="divide-y divide-[#111111]/14 border-b border-[#111111]/14">
                      {order.items.map((item) => (
                        <div
                          key={`${item.productId}-${item.colorId}-${item.size}`}
                          className="flex items-start justify-between gap-5 py-6"
                        >
                          <div className="flex gap-4">
                            <div className="h-28 w-22 shrink-0 overflow-hidden bg-[#DDD9D0]">
                              <EditorialImage
                                src={item.image}
                                alt={item.name}
                                objectPosition={item.objectPosition}
                                filterClass={item.filterClass}
                                className="h-full w-full"
                              />
                            </div>
                            <div>
                              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                                {item.sku}
                              </p>
                              <p className="mt-1 font-display text-2xl font-bold uppercase leading-[0.95] text-[#111111]">
                                {item.name}
                              </p>
                              <p className="mt-2 text-xs text-[#3B3935]">
                                {item.colorName} · Size {item.size} · Qty {item.quantity}
                              </p>
                              <p className="font-mono-tabular mt-1 text-xs text-[#595651]">
                                Unit: {formatInr(item.unitPriceInr)}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono-tabular shrink-0 text-sm font-semibold text-[#111111]">
                            {formatInr(item.unitPriceInr * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="border-b border-[#111111]/14 py-6 text-sm text-[#595651]">
                      This legacy reservation recorded {order.itemsCount}{' '}
                      {order.itemsCount === 1 ? 'piece' : 'pieces'} totalling{' '}
                      <span className="font-mono-tabular text-[#111111]">
                        {formatInr(order.totalInr)}
                      </span>
                      .
                    </p>
                  )}

                  {order.notes && (
                    <p className="mt-5 text-xs text-[#595651]">
                      <span className="font-medium uppercase tracking-[0.14em] text-[#111111]">
                        Courier Note:
                      </span>{' '}
                      {order.notes}
                    </p>
                  )}
                </div>
              </div>

              {/* Right: Summary Card & Next Actions */}
              <aside className="lg:col-span-4">
                <div className="border border-[#111111]/16 bg-[#EAE6DE] p-6 md:p-8 lg:sticky lg:top-28">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
                    Recorded Summary
                  </p>
                  <h2 className="mt-2 font-display text-3xl font-bold uppercase leading-none text-[#111111]">
                    Totals (INR)
                  </h2>

                  <dl className="mt-6 space-y-3 border-t border-b border-[#111111]/14 py-5 text-sm">
                    <div className="flex justify-between text-[#3B3935]">
                      <dt>Subtotal</dt>
                      <dd className="font-mono-tabular text-[#111111]">
                        {formatInr(order.subtotalInr ?? order.totalInr)}
                      </dd>
                    </div>
                    {(order.discountInr ?? 0) > 0 && (
                      <div className="flex justify-between text-[#3B3935]">
                        <dt>
                          Discount
                          {order.promoCode ? ` (${order.promoCode})` : ''}
                        </dt>
                        <dd className="font-mono-tabular text-[#111111]">
                          −{formatInr(order.discountInr ?? 0)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between text-[#3B3935]">
                      <dt>Shipping</dt>
                      <dd className="font-mono-tabular text-[#111111]">
                        {(order.shippingInr ?? 0) === 0
                          ? 'Complimentary'
                          : formatInr(order.shippingInr ?? 0)}
                      </dd>
                    </div>
                    {(order.giftCardAppliedInr ?? 0) > 0 && (
                      <div className="flex justify-between text-[#3B3935]">
                        <dt>
                          Gift Card{order.giftCardCode ? ` (${order.giftCardCode})` : ''}
                        </dt>
                        <dd className="font-mono-tabular text-[#111111]">
                          −{formatInr(order.giftCardAppliedInr ?? 0)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-[#111111]/12 pt-4 text-base font-semibold text-[#111111]">
                      <dt>Order Total</dt>
                      <dd className="font-mono-tabular">{formatInr(order.totalInr)}</dd>
                    </div>
                  </dl>

                  <p className="mt-4 text-xs leading-relaxed text-[#595651]">
                    Estimated delivery window for India orders is{' '}
                    <span className="font-medium text-[#111111]">
                      {order.deliveryEstimate ?? '4–6 business days'}
                    </span>{' '}
                    {order.razorpayPaymentId ||
                    order.paymentMethod === 'cod' ||
                    order.paymentStatusLabel === 'Gift Card Settled — Zero Balance Due'
                      ? '(indicative courier estimate).'
                      : '(indicative only — preview order).'}
                  </p>

                  <div className="mt-7 space-y-3">
                    <button
                      type="button"
                      onClick={onContinueShopping}
                      className="inline-flex h-12 w-full items-center justify-center gap-2.5 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                    >
                      <span>Continue Shopping</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onOpenAccountOrders}
                      className="inline-flex h-11 w-full items-center justify-center border border-[#111111]/28 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                    >
                      Track This Order
                    </button>
                    {onReportIssue && (
                      <button
                        type="button"
                        onClick={() => onReportIssue(order.orderRef)}
                        className="inline-flex h-10 w-full items-center justify-center text-[11px] font-medium uppercase tracking-[0.18em] text-[#595651] underline underline-offset-4 transition-colors hover:text-[#111111]"
                      >
                        Need Help With This Order?
                      </button>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

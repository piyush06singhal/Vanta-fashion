import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Copy, ExternalLink, Info, Loader2, RefreshCw, Truck } from 'lucide-react';
import { OrderStatus, PreviewOrder } from '../types';
import { formatInr } from '../data/catalog';
import { ORDER_STATUS_LABELS } from './OrdersPage';
import { EditorialImage } from './EditorialImage';

interface OrderDetailPageProps {
  order: PreviewOrder | null;
  orderRef?: string;
  canCancel: boolean;
  isVerified: boolean;
  onBackToOrders: () => void;
  onCancelOrder: (orderRef: string) => Promise<void>;
  onReportIssue?: (orderRef: string) => void;
}

const TRACKING_STEPS: { status: OrderStatus; label: string; detail: string }[] = [
  { status: 'placed', label: 'Order Placed', detail: 'Recorded in your account' },
  { status: 'confirmed', label: 'Confirmed', detail: 'Verified by studio ops' },
  { status: 'processing', label: 'Processing', detail: 'Prepared & quality checked' },
  { status: 'shipped', label: 'Shipped', detail: 'Handed to courier' },
  { status: 'out-for-delivery', label: 'Out for Delivery', detail: 'With local delivery partner' },
  { status: 'delivered', label: 'Delivered', detail: 'Signed at destination' },
];

export function OrderDetailPage({
  order,
  orderRef,
  canCancel,
  isVerified,
  onBackToOrders,
  onCancelOrder,
  onReportIssue,
}: OrderDetailPageProps) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'ref' | 'tracking' | null>(null);
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<{
    provider: string;
    courierName: string;
    currentStatus: string;
    expectedDelivery?: string;
    trackingUrl?: string;
    events: { timestamp: string; location: string; status: string; activity: string }[];
  } | null>(null);

  const handleCheckLiveTracking = async (trackingNumber: string, carrier?: string) => {
    setLiveBusy(true);
    setLiveError(null);
    try {
      const resp = await fetch('/api/shipping/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackingNumber, carrier }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        provider?: string;
        courierName?: string;
        currentStatus?: string;
        expectedDelivery?: string;
        trackingUrl?: string;
        events?: { timestamp: string; location: string; status: string; activity: string }[];
      };
      if (!resp.ok || !data.currentStatus) {
        setLiveError(data.error || 'Live courier tracking is currently unavailable.');
        setLiveStatus(null);
        return;
      }
      setLiveStatus({
        provider: data.provider ?? '',
        courierName: data.courierName ?? carrier ?? 'Courier',
        currentStatus: data.currentStatus,
        expectedDelivery: data.expectedDelivery,
        trackingUrl: data.trackingUrl,
        events: Array.isArray(data.events) ? data.events : [],
      });
    } catch {
      setLiveError('Unable to reach live courier tracking right now.');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleCopy = async (value: string, key: 'ref' | 'tracking') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  if (!order) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={onBackToOrders}
          className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#595651] hover:text-[#111111]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Orders</span>
        </button>
        <div className="border-t border-b border-[#111111]/14 py-14">
          <h2 className="font-display text-3xl font-bold uppercase text-[#111111]">
            Order Not Found
          </h2>
          <p className="mt-2 text-sm text-[#595651]">
            {orderRef
              ? `No order matching "${orderRef}" was found under your account.`
              : 'Select an order from your history to inspect its details.'}
          </p>
        </div>
      </div>
    );
  }

  const currentStatus: OrderStatus = order.orderStatus ?? 'placed';
  const activeIndex = TRACKING_STEPS.findIndex((s) => s.status === currentStatus);
  const isCancelled = currentStatus === 'cancelled';
  const progressPct =
    activeIndex <= 0 ? 0 : (activeIndex / (TRACKING_STEPS.length - 1)) * 100;

  const handleConfirmCancel = async () => {
    setActionError(null);
    setActionSuccess(null);
    setCancelling(true);
    try {
      await onCancelOrder(order.orderRef);
      setActionSuccess('Order cancelled.');
      setConfirmingCancel(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to cancel this order.'
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#111111]/14 pb-6">
        <button
          type="button"
          onClick={onBackToOrders}
          className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#595651] transition-colors hover:text-[#111111]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Orders</span>
        </button>
        <span
          className={`border px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] ${
            isCancelled
              ? 'border-[#7A2E2A]/45 text-[#6A2E2A]'
              : currentStatus === 'delivered'
                ? 'border-[#1F5A34]/45 text-[#1F5A34]'
                : 'border-[#111111]/25 text-[#111111]'
          }`}
        >
          {ORDER_STATUS_LABELS[currentStatus]}
        </span>
      </div>

      {/* Reference Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
            Order Reference &amp; Tracking
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="font-mono-tabular text-3xl font-semibold text-[#111111]">
              {order.orderRef}
            </h2>
            <button
              type="button"
              onClick={() => void handleCopy(order.orderRef, 'ref')}
              className="inline-flex h-8 items-center gap-1.5 border border-[#111111]/22 px-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#4B4742] transition-colors hover:border-[#111111] hover:text-[#111111]"
            >
              {copiedKey === 'ref' ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy Ref</span>
                </>
              )}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-[#595651]">
            Placed {order.createdAt} · {order.itemsCount}{' '}
            {order.itemsCount === 1 ? 'piece' : 'pieces'}
            {order.updatedAt ? ` · Last updated ${order.updatedAt}` : ''}
          </p>
        </div>
        <p className="font-mono-tabular text-2xl font-semibold text-[#111111]">
          {formatInr(order.totalInr)}
        </p>
      </div>

      {actionError && (
        <div
          role="alert"
          className="border border-[#7A2E2A]/40 bg-[#F8EAE8] px-5 py-3.5 text-xs font-medium text-[#6A2E2A]"
        >
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="border border-[#111111]/25 bg-[#EAE6DE] px-5 py-3.5 text-xs text-[#111111]"
        >
          {actionSuccess}
        </div>
      )}

      {/* Order Tracking Timeline */}
      <section className="border-t border-b border-[#111111]/14 py-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[#595651]">
            <Truck className="h-3.5 w-3.5 text-[#111111]" />
            <span>Fulfillment &amp; Tracking Status</span>
          </p>
          {!isCancelled && (
            <span className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#4B4742]">
              Stage {Math.max(1, activeIndex + 1)} / {TRACKING_STEPS.length}
            </span>
          )}
        </div>

        {isCancelled ? (
          <div className="mt-4 border border-[#7A2E2A]/30 bg-[#F8EAE8] px-5 py-4 text-xs text-[#6A2E2A]">
            This order has been cancelled. No further fulfillment or delivery steps apply.
          </div>
        ) : (
          <div className="mt-6">
            {/* Animated Progress Rail (Desktop/Tablet) */}
            <div className="relative mb-5 hidden h-[2px] w-full bg-[#111111]/12 md:block">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: progressPct / 100 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="h-full w-full origin-left bg-[#111111]"
              />
            </div>

            <ol className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-6">
              {TRACKING_STEPS.map((step, idx) => {
                const reached = activeIndex >= idx;
                const isCurrent = activeIndex === idx;
                return (
                  <motion.li
                    key={step.status}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.38,
                      delay: idx * 0.05,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="space-y-2"
                  >
                    <div
                      className={`flex h-7 w-7 items-center justify-center border text-[10px] font-medium transition-colors ${
                        reached
                          ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                          : 'border-[#111111]/25 text-[#4B4742]'
                      } ${isCurrent ? 'ring-2 ring-[#111111]/20 ring-offset-2 ring-offset-[#F2F0EB]' : ''}`}
                    >
                      {reached ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </div>
                    <p
                      className={`text-[11px] uppercase tracking-[0.12em] ${
                        isCurrent
                          ? 'font-semibold text-[#111111]'
                          : reached
                            ? 'text-[#2F2D29]'
                            : 'text-[#6B665F]'
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-[11px] leading-snug text-[#595651]">
                      {step.detail}
                    </p>
                  </motion.li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Carrier Details Only When Provided by Admin/Backend */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-[#111111]/12 bg-[#EAE6DE]/60 px-4 py-3 text-xs text-[#3B3935]">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111]" />
            {order.trackingCarrier || order.trackingNumber ? (
              <p>
                Carrier:{' '}
                <span className="font-medium text-[#111111]">
                  {order.trackingCarrier || 'Assigned manually'}
                </span>
                {' · '}
                Tracking ID:{' '}
                <span className="font-mono-tabular font-semibold text-[#111111]">
                  {order.trackingNumber || 'Pending assignment'}
                </span>
              </p>
            ) : (
              <p>
                Courier tracking details will appear here as soon as fulfillment dispatches your package and enters a verified tracking reference.
              </p>
            )}
          </div>
          {order.trackingNumber && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={liveBusy}
                onClick={() =>
                  void handleCheckLiveTracking(order.trackingNumber ?? '', order.trackingCarrier)
                }
                className="inline-flex h-8 shrink-0 items-center gap-1.5 border border-[#111111] bg-[#111111] px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A] disabled:opacity-55"
              >
                {liveBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCw className="h-3 w-3" />
                )}
                <span>Live Status</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy(order.trackingNumber ?? '', 'tracking')}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 border border-[#111111]/25 bg-[#F2F0EB] px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
              >
                {copiedKey === 'tracking' ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy Tracking</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {liveError && (
          <div className="mt-3 border border-[#111111]/15 bg-[#F2F0EB] px-4 py-2.5 text-xs text-[#595651]">
            {liveError}
          </div>
        )}

        {liveStatus && (
          <div className="mt-4 space-y-3 border border-[#111111]/18 bg-[#F2F0EB] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-[#111111]">
                {liveStatus.courierName} · {liveStatus.currentStatus}
                {liveStatus.expectedDelivery ? (
                  <span className="ml-2 font-normal text-[#595651]">
                    ETA {liveStatus.expectedDelivery}
                  </span>
                ) : null}
              </p>
              {liveStatus.trackingUrl && liveStatus.trackingUrl.startsWith('https://') && (
                <a
                  href={liveStatus.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#111111] underline underline-offset-4"
                >
                  <span>Carrier Page</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            {liveStatus.events.length > 0 ? (
              <ol className="space-y-2 border-t border-[#111111]/10 pt-3">
                {liveStatus.events.slice(0, 8).map((ev, idx) => (
                  <li key={`${ev.timestamp}-${idx}`} className="flex flex-wrap justify-between gap-2">
                    <span className="text-[#111111]">
                      {ev.activity || ev.status}
                      {ev.location ? <span className="text-[#595651]"> — {ev.location}</span> : null}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#595651]">
                      {ev.timestamp}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-[#595651]">No courier scan events reported yet.</p>
            )}
          </div>
        )}

        {order.notes && (
          <div className="mt-4 border-l-2 border-[#111111]/35 pl-4 text-xs text-[#3B3935]">
            <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111]">
              Order Note:{' '}
            </span>
            {order.notes}
          </div>
        )}
      </section>

      {/* Line Items */}
      <section>
        <h3 className="font-display text-2xl font-bold uppercase text-[#111111]">
          Purchased Pieces
        </h3>
        <div className="mt-4 divide-y divide-[#111111]/14 border-t border-b border-[#111111]/14">
          {order.items && order.items.length > 0 ? (
            order.items.map((item) => (
              <div
                key={`${item.productId}-${item.colorId}-${item.size}`}
                className="flex items-start justify-between gap-4 py-5"
              >
                <div className="flex gap-4">
                  <div className="h-24 w-20 shrink-0 overflow-hidden bg-[#DDD9D0]">
                    <EditorialImage
                      src={item.image}
                      alt={item.name}
                      objectPosition={item.objectPosition}
                      filterClass={item.filterClass}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="text-xs">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                      {item.sku}
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold uppercase leading-none text-[#111111]">
                      {item.name}
                    </p>
                    <p className="mt-2 text-[#3B3935]">
                      {item.colorName} · Size {item.size} · Qty {item.quantity}
                    </p>
                    <p className="font-mono-tabular mt-1 text-[#595651]">
                      Unit: {formatInr(item.unitPriceInr)}
                    </p>
                  </div>
                </div>
                <span className="font-mono-tabular text-sm font-semibold text-[#111111]">
                  {formatInr(item.unitPriceInr * item.quantity)}
                </span>
              </div>
            ))
          ) : (
            <p className="py-5 text-sm text-[#595651]">
              Line item details were not recorded for this legacy preview reservation.
            </p>
          )}
        </div>
      </section>

      {/* Metadata & Pricing Grid */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#595651]">
            Delivery Address
          </p>
          <div className="mt-3 space-y-1 text-sm text-[#3B3935]">
            {order.shippingAddress ? (
              <>
                {order.customerName && (
                  <p className="font-medium text-[#111111]">{order.customerName}</p>
                )}
                <p>{order.shippingAddress.line1}</p>
                {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
                <p>
                  {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                  <span className="font-mono-tabular">{order.shippingAddress.postalCode}</span>
                </p>
                <p>{order.shippingAddress.country}</p>
                {order.phone && <p className="font-mono-tabular text-xs">{order.phone}</p>}
              </>
            ) : (
              <p>No shipping address recorded.</p>
            )}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#595651]">
            Payment &amp; Dispatch
          </p>
          <div className="mt-3 space-y-2 text-sm text-[#3B3935]">
            <p>
              <span className="font-medium text-[#111111]">
                {order.paymentLabel ?? 'Payment Selection'}
              </span>
              <br />
              <span className="text-xs text-[#595651]">
                {order.paymentStatusLabel ?? 'Demonstration / Unpaid — No Real Payment Processed'}
              </span>
              {order.razorpayPaymentId && (
                <>
                  <br />
                  <span className="font-mono-tabular text-[11px] text-[#595651]">
                    Razorpay Ref: {order.razorpayPaymentId}
                  </span>
                </>
              )}
              {order.refundId && (
                <>
                  <br />
                  <span className="font-mono-tabular text-[11px] text-[#7A2E2A]">
                    Refund ID: {order.refundId}
                  </span>
                </>
              )}
            </p>
            <p>
              <span className="font-medium text-[#111111]">
                {order.deliveryLabel ?? 'Standard Courier'}
              </span>
              <br />
              <span className="text-xs text-[#595651]">
                Est. {order.deliveryEstimate ?? '4–6 business days'}
              </span>
            </p>
          </div>
        </div>

        <div className="border border-[#111111]/16 bg-[#EAE6DE] p-5">
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#595651]">
            Pricing Breakdown
          </p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-[#3B3935]">
              <dt>Subtotal</dt>
              <dd className="font-mono-tabular text-[#111111]">
                {formatInr(order.subtotalInr ?? order.totalInr)}
              </dd>
            </div>
            {(order.discountInr ?? 0) > 0 && (
              <div className="flex justify-between text-[#3B3935]">
                <dt>
                  Discount{order.promoCode ? ` (${order.promoCode})` : ''}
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
            <div className="flex justify-between border-t border-[#111111]/14 pt-3 font-semibold text-[#111111]">
              <dt>Total (INR)</dt>
              <dd className="font-mono-tabular">{formatInr(order.totalInr)}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Cancel Order Action (Strictly Only When Order Status is 'placed' and Verified) */}
      {canCancel && currentStatus === 'placed' && isVerified && (
        <div className="border-t border-[#111111]/14 pt-6">
          {!confirmingCancel ? (
            <button
              type="button"
              onClick={() => setConfirmingCancel(true)}
              className="border border-[#7A2E2A]/50 px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#6A2E2A] transition-colors hover:bg-[#7A2E2A] hover:text-[#F2F0EB]"
            >
              Cancel Order
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-4 border border-[#7A2E2A]/35 bg-[#F8EAE8] p-5">
              <p className="text-xs text-[#6A2E2A]">
                Cancel order <span className="font-mono-tabular font-semibold">{order.orderRef}</span>? This cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleConfirmCancel}
                  className="bg-[#6A2E2A] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB] disabled:opacity-60"
                >
                  {cancelling ? 'Cancelling…' : 'Confirm Cancel'}
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setConfirmingCancel(false)}
                  className="border border-[#111111]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111]"
                >
                  Keep Order
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {onReportIssue && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#111111]/14 pt-6">
          <div className="text-xs text-[#595651]">
            <p className="font-medium uppercase tracking-[0.14em] text-[#111111]">
              Need Help With This Order?
            </p>
            <p className="mt-1">
              Report a delivery delay, missing item, sizing exchange, or payment question.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onReportIssue(order.orderRef)}
            className="border border-[#111111] px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
          >
            Report an Issue
          </button>
        </div>
      )}
    </div>
  );
}

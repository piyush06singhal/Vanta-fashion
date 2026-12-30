import { useState } from 'react';
import { ArrowLeft, Check, Info } from 'lucide-react';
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
}

const TRACKING_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'placed', label: 'Order Placed' },
  { status: 'confirmed', label: 'Confirmed' },
  { status: 'processing', label: 'Processing' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'out-for-delivery', label: 'Out for Delivery' },
  { status: 'delivered', label: 'Delivered' },
];

export function OrderDetailPage({
  order,
  orderRef,
  canCancel,
  isVerified,
  onBackToOrders,
  onCancelOrder,
}: OrderDetailPageProps) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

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
        <span className="border border-[#111111]/25 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#111111]">
          {ORDER_STATUS_LABELS[currentStatus]}
        </span>
      </div>

      {/* Reference Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
            Order Reference
          </p>
          <h2 className="mt-1 font-mono-tabular text-3xl font-semibold text-[#111111]">
            {order.orderRef}
          </h2>
          <p className="mt-1 text-xs text-[#595651]">
            Placed {order.createdAt} · {order.itemsCount}{' '}
            {order.itemsCount === 1 ? 'piece' : 'pieces'}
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
        <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#595651]">
          Fulfillment & Tracking Status
        </p>

        {isCancelled ? (
          <div className="mt-4 border border-[#7A2E2A]/30 bg-[#F8EAE8] px-5 py-4 text-xs text-[#6A2E2A]">
            This order has been cancelled. No further fulfillment or delivery steps apply.
          </div>
        ) : (
          <ol className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {TRACKING_STEPS.map((step, idx) => {
              const reached = activeIndex >= idx;
              const isCurrent = activeIndex === idx;
              return (
                <li key={step.status} className="space-y-2">
                  <div
                    className={`flex h-7 w-7 items-center justify-center border text-[10px] font-medium ${
                      reached
                        ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                        : 'border-[#111111]/25 text-[#4B4742]'
                    }`}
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
                </li>
              );
            })}
          </ol>
        )}

        {/* Carrier Details Only When Provided by Backend */}
        <div className="mt-6 flex items-start gap-2.5 text-xs text-[#595651]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111]" />
          {order.trackingCarrier || order.trackingNumber ? (
            <p>
              Carrier:{' '}
              <span className="font-medium text-[#111111]">
                {order.trackingCarrier ?? '—'}
              </span>{' '}
              · Tracking:{' '}
              <span className="font-mono-tabular text-[#111111]">
                {order.trackingNumber ?? '—'}
              </span>
            </p>
          ) : (
            <p>
              Live carrier tracking details will appear here once assigned by fulfillment. No tracking number has been issued for this order yet.
            </p>
          )}
        </div>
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
            Payment & Dispatch
          </p>
          <div className="mt-3 space-y-2 text-sm text-[#3B3935]">
            <p>
              <span className="font-medium text-[#111111]">
                {order.paymentLabel ?? 'Preview Selection'}
              </span>
              <br />
              <span className="text-xs text-[#595651]">
                {order.paymentStatusLabel ?? 'Demonstration / Unpaid — No Real Payment Processed'}
              </span>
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
            <div className="flex justify-between text-[#3B3935]">
              <dt>Shipping</dt>
              <dd className="font-mono-tabular text-[#111111]">
                {(order.shippingInr ?? 0) === 0
                  ? 'Complimentary'
                  : formatInr(order.shippingInr ?? 0)}
              </dd>
            </div>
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
    </div>
  );
}

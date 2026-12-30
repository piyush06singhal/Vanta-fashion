import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { OrderStatus, PreviewOrder } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';

interface OrdersPageProps {
  orders: PreviewOrder[];
  loading: boolean;
  onOpenOrder: (orderRef: string) => void;
  onContinueShopping: () => void;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'Order Placed',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  'out-for-delivery': 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const FILTER_OPTIONS: { value: 'all' | OrderStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'placed', label: 'Placed' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'out-for-delivery', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function OrdersPage({
  orders,
  loading,
  onOpenOrder,
  onContinueShopping,
}: OrdersPageProps) {
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');

  const visibleOrders =
    filter === 'all'
      ? orders
      : orders.filter((o) => (o.orderStatus ?? 'placed') === filter);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#111111]/14 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
            Order Archive
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
            Orders
          </h2>
        </div>
        <span className="font-mono-tabular text-xs uppercase tracking-[0.16em] text-[#595651]">
          {visibleOrders.length} {visibleOrders.length === 1 ? 'Order' : 'Orders'}
        </span>
      </div>

      {/* Status Filter Strip */}
      {orders.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.value;
            const count =
              opt.value === 'all'
                ? orders.length
                : orders.filter((o) => (o.orderStatus ?? 'placed') === opt.value).length;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFilter(opt.value)}
                className={`inline-flex h-10 items-center gap-2 border px-4 text-[11px] font-medium uppercase tracking-[0.14em] whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                    : 'border-[#111111]/22 text-[#4B4742] hover:border-[#111111] hover:text-[#111111]'
                }`}
              >
                <span>{opt.label}</span>
                {count > 0 && (
                  <span className="font-mono-tabular text-[10px] opacity-75">
                    ({count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="border-t border-b border-[#111111]/14 py-12 text-xs uppercase tracking-[0.18em] text-[#595651]">
          Loading order history…
        </div>
      ) : orders.length === 0 ? (
        <div className="border-t border-b border-[#111111]/14 py-16">
          <p className="font-display text-3xl font-bold uppercase text-[#111111]">
            No orders yet.
          </p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#595651]">
            Orders placed from your shopping bag while signed in will appear here with full item details and status history.
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="mt-7 inline-flex h-11 items-center gap-2.5 bg-[#111111] px-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
          >
            <span>Explore Collection</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="border-t border-b border-[#111111]/14 py-14">
          <p className="text-sm text-[#595651]">
            No orders match the <span className="font-medium text-[#111111]">{FILTER_OPTIONS.find((f) => f.value === filter)?.label}</span> status.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-4 text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4"
          >
            Show All Orders
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#111111]/14 border-t border-b border-[#111111]/14">
          {visibleOrders.map((order) => {
            const st = order.orderStatus ?? 'placed';
            return (
              <article key={order.orderRef} className="py-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono-tabular text-sm font-semibold text-[#111111]">
                        {order.orderRef}
                      </span>
                      <span className="border border-[#111111]/25 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#111111]">
                        {ORDER_STATUS_LABELS[st]}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#595651]">
                      Placed {order.createdAt} · {order.itemsCount}{' '}
                      {order.itemsCount === 1 ? 'piece' : 'pieces'} ·{' '}
                      {order.paymentStatusLabel ?? 'Demonstration / Unpaid'}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="font-mono-tabular text-base font-semibold text-[#111111]">
                      {formatInr(order.totalInr)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenOrder(order.orderRef)}
                      className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#111111] underline underline-offset-4 hover:opacity-65"
                    >
                      <span>View Order Details</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {order.items && order.items.length > 0 && (
                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {order.items.slice(0, 4).map((item) => (
                      <div
                        key={`${order.orderRef}-${item.productId}-${item.colorId}-${item.size}`}
                        className="flex items-center gap-3.5"
                      >
                        <div className="h-20 w-16 shrink-0 overflow-hidden bg-[#DDD9D0]">
                          <EditorialImage
                            src={item.image}
                            alt={item.name}
                            objectPosition={item.objectPosition}
                            filterClass={item.filterClass}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 text-xs">
                          <p className="truncate font-semibold text-[#111111]">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-[#595651]">
                            {item.colorName} · Size {item.size}
                          </p>
                          <p className="font-mono-tabular mt-0.5 text-[#3B3935]">
                            Qty {item.quantity} · {formatInr(item.unitPriceInr * item.quantity)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { formatInr } from '../../data/catalog';
import { PreviewOrder, Product } from '../../types';

interface AdminAnalyticsProps {
  orders: PreviewOrder[];
  products: Product[];
}

type RangeKey = '7d' | '30d' | '90d' | 'all';

export function AdminAnalytics({ orders, products }: AdminAnalyticsProps) {
  const [range, setRange] = useState<RangeKey>('30d');

  const filteredOrders = useMemo(() => {
    const active = orders.filter((o) => o.orderStatus !== 'cancelled');
    if (range === 'all') return active;
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const cutoff = Date.now() - days * 86_400_000;
    return active.filter((o) => !o.createdAtMs || o.createdAtMs >= cutoff);
  }, [orders, range]);

  const totalRevenue = useMemo(
    () => filteredOrders.reduce((s, o) => s + Number(o.totalInr || 0), 0),
    [filteredOrders]
  );

  const avgOrderValue =
    filteredOrders.length > 0 ? Math.round(totalRevenue / filteredOrders.length) : 0;

  const totalUnits = useMemo(
    () => filteredOrders.reduce((s, o) => s + Number(o.itemsCount || 0), 0),
    [filteredOrders]
  );

  const categoryPerformance = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const catStats = new Map<string, { category: string; units: number; revenue: number }>();
    for (const o of filteredOrders) {
      for (const item of o.items ?? []) {
        const cat = productMap.get(item.productId)?.category ?? 'other';
        const cur = catStats.get(cat) ?? { category: cat, units: 0, revenue: 0 };
        cur.units += item.quantity;
        cur.revenue += item.unitPriceInr * item.quantity;
        catStats.set(cat, cur);
      }
    }
    return Array.from(catStats.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders, products]);

  const maxCatRevenue = Math.max(1, ...categoryPerformance.map((c) => c.revenue));

  const dailyBars = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const o of filteredOrders) {
      const label = o.createdAt || 'Recent';
      byDate.set(label, (byDate.get(label) ?? 0) + Number(o.totalInr || 0));
    }
    return Array.from(byDate.entries()).slice(-10);
  }, [filteredOrders]);

  const maxDayRev = Math.max(1, ...dailyBars.map(([, v]) => v));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#111111]/12 pb-4">
        <p className="text-xs text-[#595651]">
          Derived strictly from recorded Firestore demonstration orders (excluding cancelled).
        </p>
        <div className="flex border border-[#111111]/20">
          {(['7d', '30d', '90d', 'all'] as RangeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`px-3.5 py-1.5 font-mono-tabular text-[10px] uppercase tracking-[0.16em] ${
                range === key
                  ? 'bg-[#111111] text-[#F2F0EB]'
                  : 'text-[#595651] hover:text-[#111111]'
              }`}
            >
              {key === 'all' ? 'All Time' : key}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-px border border-[#111111]/12 bg-[#111111]/12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
            Revenue
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {formatInr(totalRevenue)}
          </p>
        </div>
        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
            Active Orders
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {filteredOrders.length}
          </p>
        </div>
        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
            Avg Order Value
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {filteredOrders.length > 0 ? formatInr(avgOrderValue) : '—'}
          </p>
        </div>
        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
            Units Ordered
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {totalUnits}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="border border-[#111111]/12 p-6 lg:col-span-7">
          <h2 className="border-b border-[#111111]/12 pb-3 font-display text-2xl font-bold uppercase leading-none">
            Revenue by Order Date
          </h2>
          {dailyBars.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#595651]">
              No active orders in this date range.
            </p>
          ) : (
            <div className="mt-6 flex h-56 items-end gap-3 border-b border-[#111111]/15 pb-3">
              {dailyBars.map(([label, amount]) => {
                const heightPct = Math.max(8, Math.round((amount / maxDayRev) * 100));
                return (
                  <div key={label} className="flex flex-1 flex-col items-center justify-end gap-2 h-full">
                    <span className="font-mono-tabular text-[9px] text-[#595651]">
                      {formatInr(amount)}
                    </span>
                    <div
                      className="w-full max-w-[44px] bg-[#111111]"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="w-full truncate text-center font-mono-tabular text-[9px] uppercase text-[#595651]">
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="border border-[#111111]/12 p-6 lg:col-span-5">
          <h2 className="border-b border-[#111111]/12 pb-3 font-display text-2xl font-bold uppercase leading-none">
            Category Performance
          </h2>
          {categoryPerformance.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#595651]">
              No category sales recorded yet.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {categoryPerformance.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="uppercase tracking-[0.12em] font-medium">
                      {cat.category} ({cat.units} units)
                    </span>
                    <span className="font-mono-tabular font-semibold">
                      {formatInr(cat.revenue)}
                    </span>
                  </div>
                  <div className="h-2 bg-[#111111]/8">
                    <div
                      className="h-full bg-[#111111]"
                      style={{ width: `${Math.round((cat.revenue / maxCatRevenue) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="border border-[#111111]/15 bg-[#EAE6DE] p-5 text-xs text-[#3B3935]">
        <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111]">
          Unavailable Metrics
        </p>
        <p className="mt-1.5 leading-relaxed">
          Storefront sessions, conversion rate, checkout abandonment, traffic attribution, and settled payment-gateway net payouts are not yet connected to an external analytics or payment platform and are intentionally omitted instead of estimated.
        </p>
      </div>
    </div>
  );
}

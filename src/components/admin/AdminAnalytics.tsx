import { useMemo, useState } from 'react';
import { formatInr } from '../../data/catalog';
import {
  AbandonedCartRecord,
  LoyaltyAccount,
  PreviewOrder,
  Product,
  ProductReview,
  PromotionRecord,
  ReferralRecord,
} from '../../types';

interface AdminAnalyticsProps {
  orders: PreviewOrder[];
  products: Product[];
  reviews?: ProductReview[];
  loyaltyAccounts?: LoyaltyAccount[];
  referrals?: ReferralRecord[];
  abandonedCarts?: AbandonedCartRecord[];
  promotions?: PromotionRecord[];
}

type RangeKey = '7d' | '30d' | '90d' | 'all';

export function AdminAnalytics({
  orders,
  products,
  reviews = [],
  loyaltyAccounts = [],
  referrals = [],
  abandonedCarts = [],
  promotions = [],
}: AdminAnalyticsProps) {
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

  // Retention metrics computed strictly from active filtered orders
  const retentionStats = useMemo(() => {
    const byUser = new Map<string, { count: number; revenue: number }>();
    for (const o of filteredOrders) {
      if (!o.userId) continue;
      const cur = byUser.get(o.userId) ?? { count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += Number(o.totalInr || 0);
      byUser.set(o.userId, cur);
    }
    const buyers = Array.from(byUser.values());
    const newBuyers = buyers.filter((b) => b.count === 1).length;
    const returningBuyers = buyers.filter((b) => b.count >= 2).length;
    const repeatRatePct =
      buyers.length > 0 ? Math.round((returningBuyers / buyers.length) * 100) : null;
    const clvEstimate =
      buyers.length >= 2
        ? Math.round(buyers.reduce((s, b) => s + b.revenue, 0) / buyers.length)
        : null;
    return {
      uniqueBuyers: buyers.length,
      newBuyers,
      returningBuyers,
      repeatRatePct,
      clvEstimate,
    };
  }, [filteredOrders]);

  const promoRedemptions = promotions.reduce((s, p) => s + p.usedCount, 0);
  const unconvertedCarts = abandonedCarts.filter((c) => !c.converted && c.itemsCount > 0);
  const avgReviewRating =
    reviews.filter((r) => r.status === 'approved').length > 0
      ? (
          reviews
            .filter((r) => r.status === 'approved')
            .reduce((s, r) => s + r.rating, 0) /
          reviews.filter((r) => r.status === 'approved').length
        ).toFixed(1)
      : null;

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
                    <span className="font-mono-tabular text-[10px] text-[#4B4742]">
                      {formatInr(amount)}
                    </span>
                    <div
                      className="w-full max-w-[44px] bg-[#111111]"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="w-full truncate text-center font-mono-tabular text-[10px] uppercase text-[#4B4742]">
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

      {/* Phase 5: Retention & Growth Metrics */}
      <section className="space-y-4">
        <h2 className="border-b border-[#111111]/12 pb-2 font-display text-2xl font-bold uppercase leading-none">
          Retention & Growth Analytics
        </h2>
        <div className="grid grid-cols-1 gap-px border border-[#111111]/12 bg-[#111111]/12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-[#F2F0EB] p-5">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              New vs Returning Buyers
            </p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
              {retentionStats.newBuyers} / {retentionStats.returningBuyers}
            </p>
          </div>
          <div className="bg-[#F2F0EB] p-5">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Repeat Purchase Rate
            </p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
              {retentionStats.repeatRatePct !== null ? `${retentionStats.repeatRatePct}%` : '—'}
            </p>
          </div>
          <div className="bg-[#F2F0EB] p-5">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Observed CLV (≥2 Buyers)
            </p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
              {retentionStats.clvEstimate !== null ? formatInr(retentionStats.clvEstimate) : 'Insufficient'}
            </p>
          </div>
          <div className="bg-[#F2F0EB] p-5">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Avg Approved Rating
            </p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
              {avgReviewRating ? `${avgReviewRating}★` : '—'}
            </p>
          </div>
          <div className="bg-[#F2F0EB] p-5">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Loyalty Accounts
            </p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
              {loyaltyAccounts.length}
            </p>
          </div>
          <div className="bg-[#F2F0EB] p-5">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Referrals Logged
            </p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
              {referrals.length}
            </p>
          </div>
          <div className="bg-[#F2F0EB] p-5">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Unconverted Carts
            </p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
              {unconvertedCarts.length}
            </p>
          </div>
          <div className="bg-[#F2F0EB] p-5">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Promo Uses Logged
            </p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
              {promoRedemptions}
            </p>
          </div>
        </div>
      </section>

      <div className="border border-[#111111]/15 bg-[#EAE6DE] p-5 text-xs text-[#3B3935]">
        <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111]">
          Unavailable Metrics
        </p>
        <p className="mt-1.5 leading-relaxed">
          Storefront sessions, traffic attribution, email open/click rates, automated email recovery revenue, and settled payment-gateway net payouts are not yet connected to external analytics, email, or payment platforms and are intentionally omitted instead of estimated.
        </p>
      </div>
    </div>
  );
}

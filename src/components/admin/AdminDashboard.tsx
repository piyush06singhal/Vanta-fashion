import { useMemo } from 'react';
import { ArrowRight, Database } from 'lucide-react';
import { formatInr } from '../../data/catalog';
import {
  InventoryLogEntry,
  PreviewOrder,
  Product,
  StoreSettings,
} from '../../types';
import { AdminSection } from '../../utils/collectionRouting';
import { countLowStockProducts } from '../../lib/adminStore';

interface AdminDashboardProps {
  products: Product[];
  orders: PreviewOrder[];
  inventoryLogs: InventoryLogEntry[];
  settings: StoreSettings;
  isLiveCatalog: boolean;
  missingBaselineCount?: number;
  seeding: boolean;
  onSeedBaseline: () => void;
  onSyncMissingBaseline?: () => void;
  onNavigate: (section: AdminSection) => void;
}

export function AdminDashboard({
  products,
  orders,
  inventoryLogs,
  settings,
  isLiveCatalog,
  missingBaselineCount = 0,
  seeding,
  onSeedBaseline,
  onSyncMissingBaseline,
  onNavigate,
}: AdminDashboardProps) {
  const activeOrders = useMemo(
    () => orders.filter((o) => o.orderStatus !== 'cancelled'),
    [orders]
  );

  const totalRevenue = useMemo(
    () => activeOrders.reduce((sum, o) => sum + Number(o.totalInr || 0), 0),
    [activeOrders]
  );

  const pendingOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.orderStatus === 'placed' ||
          o.orderStatus === 'confirmed' ||
          o.orderStatus === 'processing'
      ).length,
    [orders]
  );

  const lowStockCount = useMemo(
    () => countLowStockProducts(products, settings.lowStockDefaultThreshold),
    [products, settings.lowStockDefaultThreshold]
  );

  const bestSellers = useMemo(() => {
    const map = new Map<string, { name: string; sku: string; units: number; revenue: number }>();
    for (const order of activeOrders) {
      for (const item of order.items ?? []) {
        const cur = map.get(item.productId) ?? {
          name: item.name,
          sku: item.sku,
          units: 0,
          revenue: 0,
        };
        cur.units += item.quantity;
        cur.revenue += item.unitPriceInr * item.quantity;
        map.set(item.productId, cur);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [activeOrders]);

  const statusBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      placed: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      const s = o.orderStatus ?? 'placed';
      if (s === 'out-for-delivery') {
        counts.shipped += 1;
      } else if (s in counts) {
        counts[s] += 1;
      }
    }
    return counts;
  }, [orders]);

  const paidOrdersCount = useMemo(
    () =>
      activeOrders.filter(
        (o) =>
          Boolean(o.razorpayPaymentId) ||
          o.paymentStatusLabel === 'Gift Card Settled — Zero Balance Due'
      ).length,
    [activeOrders]
  );

  const maxStatusCount = Math.max(1, ...Object.values(statusBreakdown));

  const kpis = [
    {
      label: 'Total Orders',
      value: String(orders.length),
      sub: `${activeOrders.length} active · ${orders.length - activeOrders.length} cancelled`,
    },
    {
      label: 'Recorded Revenue',
      value: formatInr(totalRevenue),
      sub:
        activeOrders.length === 0
          ? 'No active orders yet'
          : paidOrdersCount > 0
            ? `${paidOrdersCount} Razorpay / gift settled · ${activeOrders.length - paidOrdersCount} COD / preview`
            : `${activeOrders.length} COD / preview order${activeOrders.length === 1 ? '' : 's'}`,
    },
    {
      label: 'Products',
      value: String(products.length),
      sub: `${products.filter((p) => (p.status ?? 'published') === 'published').length} published`,
    },
    {
      label: 'Low-Stock Products',
      value: isLiveCatalog ? String(lowStockCount) : '—',
      sub: isLiveCatalog
        ? `Threshold ≤ ${settings.lowStockDefaultThreshold} units`
        : 'Seed catalog to track stock',
    },
    {
      label: 'Pending Orders',
      value: String(pendingOrdersCount),
      sub: 'Placed / confirmed / processing',
    },
  ];

  return (
    <div className="space-y-8">
      {!isLiveCatalog && (
        <div className="flex flex-col justify-between gap-4 border border-[#111111]/25 bg-[#080808] p-6 text-[#F2F0EB] md:flex-row md:items-center">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#B6B0A7]">
              <Database className="h-3.5 w-3.5" />
              <span>Catalog Not Yet Seeded in Firestore</span>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#E4DFD6]">
              The storefront is currently displaying the bundled Archive 04 baseline catalog. Seed it once to Firestore so product edits, inventory adjustments, collections, campaigns, and store settings persist live.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={onSeedBaseline}
            className="h-11 shrink-0 bg-[#F2F0EB] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#DDD8CE] disabled:opacity-50"
          >
            {seeding ? 'Seeding…' : 'Seed Baseline Catalog'}
          </button>
        </div>
      )}

      {isLiveCatalog && missingBaselineCount > 0 && onSyncMissingBaseline && (
        <div className="flex flex-col justify-between gap-4 border border-[#111111]/25 bg-[#161615] p-6 text-[#F2F0EB] md:flex-row md:items-center">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#B6B0A7]">
              <Database className="h-3.5 w-3.5" />
              <span>New Archive Releases Detected ({missingBaselineCount})</span>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#E4DFD6]">
              {missingBaselineCount} new Archive 04 {missingBaselineCount === 1 ? 'garment is' : 'garments are'} available in the updated storefront catalogue. Sync missing entries safely to Firestore without overwriting your existing stock or prices.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={onSyncMissingBaseline}
            className="h-11 shrink-0 bg-[#F2F0EB] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#DDD8CE] disabled:opacity-50"
          >
            {seeding ? 'Syncing…' : `Sync ${missingBaselineCount} New Pieces`}
          </button>
        </div>
      )}

      {isLiveCatalog && missingBaselineCount === 0 && (
        <div className="flex flex-col justify-between gap-3 border border-[#111111]/16 bg-[#EAE6DE] px-5 py-4 text-[#111111] md:flex-row md:items-center">
          <div>
            <p className="flex items-center gap-2 font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#14532D]">
              <Database className="h-3.5 w-3.5" />
              <span>Baseline Catalog Seeded &amp; Live in Firestore</span>
            </p>
            <p className="mt-1 text-xs text-[#3B3935]">
              All {products.length} Archive 04 garments, collections, campaigns, and store settings are active in Firestore.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="h-9 border border-[#111111]/25 px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
            >
              Manage Products
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="h-9 border border-[#111111]/25 px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
            >
              View Inventory
            </button>
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-px border border-[#111111]/12 bg-[#111111]/12 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="bg-[#F2F0EB] p-5">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#595651]">
              {kpi.label}
            </p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums text-[#111111]">
              {kpi.value}
            </p>
            <p className="mt-2 text-[11px] text-[#595651]">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Order Pipeline Overview */}
        <section className="border border-[#111111]/12 bg-[#F2F0EB] p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#111111]/12 pb-3">
            <h2 className="font-display text-2xl font-bold uppercase leading-none">
              Sales &amp; Order Pipeline
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651] hover:text-[#111111]"
            >
              <span>Full Analytics</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-[#595651]">
                No orders recorded in Firestore yet. Once customers submit orders through Checkout, real revenue and fulfillment breakdowns appear here.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-3.5">
              {Object.entries(statusBreakdown).map(([status, count]) => {
                const pct = Math.round((count / maxStatusCount) * 100);
                return (
                  <div key={status} className="grid grid-cols-12 items-center gap-3">
                    <span className="col-span-4 font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#3B3935]">
                      {status}
                    </span>
                    <div className="col-span-6 h-2 bg-[#111111]/8">
                      <div
                        className={`h-full ${status === 'cancelled' ? 'bg-[#7A2E2A]' : 'bg-[#111111]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="col-span-2 text-right font-mono-tabular text-xs font-medium text-[#111111]">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Best-Selling Products */}
        <section className="border border-[#111111]/12 bg-[#F2F0EB] p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#111111]/12 pb-3">
            <h2 className="font-display text-2xl font-bold uppercase leading-none">
              Best-Selling Products
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651] hover:text-[#111111]"
            >
              <span>Catalog</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {bestSellers.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#595651]">
              Insufficient order data to rank best-selling garments.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#111111]/10">
              {bestSellers.map((item) => (
                <div
                  key={item.sku || item.name}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#111111]">
                      {item.name}
                    </p>
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#595651]">
                      {item.sku} · {item.units} {item.units === 1 ? 'unit' : 'units'}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono-tabular text-xs font-semibold text-[#111111]">
                    {formatInr(item.revenue)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Split: Recent Orders + Inventory Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="border border-[#111111]/12 bg-[#F2F0EB] p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#111111]/12 pb-3">
            <h2 className="font-display text-2xl font-bold uppercase leading-none">
              Recent Orders
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651] hover:text-[#111111]"
            >
              <span>Manage All</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {orders.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#595651]">
              No recent orders found.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#111111]/10 font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    <th className="py-2.5 pr-3">Order Ref</th>
                    <th className="py-2.5 pr-3">Customer</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111111]/8">
                  {orders.slice(0, 6).map((o) => (
                    <tr key={o.orderRef}>
                      <td className="py-3 pr-3 font-mono-tabular font-medium text-[#111111]">
                        {o.orderRef}
                      </td>
                      <td className="py-3 pr-3 text-[#3B3935]">
                        {o.customerName || o.email || '—'}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="border border-[#111111]/20 px-2 py-0.5 font-mono-tabular text-[10px] uppercase">
                          {o.orderStatus ?? 'placed'}
                        </span>
                      </td>
                      <td className="py-3 text-right font-mono-tabular font-medium text-[#111111]">
                        {formatInr(o.totalInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="border border-[#111111]/12 bg-[#F2F0EB] p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#111111]/12 pb-3">
            <h2 className="font-display text-2xl font-bold uppercase leading-none">
              Recent Inventory Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651] hover:text-[#111111]"
            >
              <span>Inventory</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {inventoryLogs.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#595651]">
              No stock adjustments logged yet.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#111111]/10">
              {inventoryLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#111111]">
                      {log.productName} · {log.colorId}/{log.size}
                    </p>
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#595651]">
                      {log.reason} · {log.createdAt || 'just now'}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono-tabular text-xs font-semibold ${
                      log.delta >= 0 ? 'text-[#1F5A34]' : 'text-[#7A2E2A]'
                    }`}
                  >
                    {log.delta >= 0 ? `+${log.delta}` : log.delta}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

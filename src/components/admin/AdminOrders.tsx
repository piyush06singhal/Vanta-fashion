import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Eye, X } from 'lucide-react';
import { formatInr } from '../../data/catalog';
import { OrderStatus, PreviewOrder } from '../../types';
import { updateOrderStatusAdmin } from '../../lib/adminStore';
import { AdminConfirmModal } from './AdminConfirmModal';

interface AdminOrdersProps {
  orders: PreviewOrder[];
  onChanged: (msg: string) => Promise<void>;
}

const ORDER_STATUSES: OrderStatus[] = [
  'placed',
  'confirmed',
  'processing',
  'shipped',
  'out-for-delivery',
  'delivered',
  'cancelled',
];

export function AdminOrders({ orders, onChanged }: AdminOrdersProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selected, setSelected] = useState<PreviewOrder | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('placed');
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !confirmCancelOpen) setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, saving, confirmCancelOpen]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && (o.orderStatus ?? 'placed') !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.orderRef.toLowerCase().includes(q) ||
        (o.customerName ?? '').toLowerCase().includes(q) ||
        (o.email ?? '').toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const openOrder = (order: PreviewOrder) => {
    setError(null);
    setSelected(order);
    setNextStatus(order.orderStatus ?? 'placed');
    setCarrier(order.trackingCarrier ?? '');
    setTracking(order.trackingNumber ?? '');
    setAdminNotes(order.adminNotes ?? '');
  };

  const commitUpdate = async (statusOverride?: OrderStatus) => {
    if (!selected || !selected.userId) {
      setError('Order is missing owning customer UID.');
      return;
    }
    const targetStatus = statusOverride ?? nextStatus;
    setSaving(true);
    setError(null);
    try {
      await updateOrderStatusAdmin({
        userId: selected.userId,
        orderRef: selected.orderRef,
        status: targetStatus,
        trackingCarrier: carrier,
        trackingNumber: tracking,
        adminNotes,
      });
      setConfirmCancelOpen(false);
      setSelected(null);
      await onChanged(`Order ${selected.orderRef} updated to ${targetStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (nextStatus === 'cancelled' && selected?.orderStatus !== 'cancelled') {
      setConfirmCancelOpen(true);
      return;
    }
    void commitUpdate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-[#111111]/14 pb-5">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order ID, customer name, or email…"
          className="h-10 min-w-[220px] flex-1 border border-[#111111]/25 bg-transparent px-3.5 text-sm text-[#111111] placeholder-[#6B665F] outline-none focus:border-[#111111]"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 border border-[#111111]/25 bg-[#F2F0EB] px-3 text-xs uppercase tracking-[0.14em] text-[#111111] outline-none"
        >
          <option value="all">All Status ({orders.length})</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {(search || statusFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
            }}
            className="h-10 border border-[#111111]/25 px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#4B4742] hover:border-[#111111] hover:text-[#111111]"
          >
            Reset
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[#111111]/12 py-14 text-center text-sm text-[#595651]">
          No orders found matching your criteria.
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#111111]/12">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              <tr>
                <th className="px-4 py-3">Order Ref</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3 text-right">Units</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {filtered.map((o) => (
                <tr key={o.orderRef}>
                  <td className="px-4 py-3 font-mono-tabular font-medium text-[#111111]">
                    {o.orderRef}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[#595651]">
                    {o.createdAt || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#111111]">{o.customerName || '—'}</p>
                    <p className="text-[11px] text-[#595651]">{o.email}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular">{o.itemsCount}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-medium">
                    {formatInr(o.totalInr)}
                  </td>
                  <td className="px-4 py-3 text-[11px] uppercase text-[#595651]">
                    {o.paymentMethod ?? '—'} · Unpaid
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`border px-2 py-0.5 font-mono-tabular text-[10px] uppercase ${
                        o.orderStatus === 'cancelled'
                          ? 'border-[#7A2E2A]/40 text-[#7A2E2A]'
                          : o.orderStatus === 'delivered'
                            ? 'border-[#1F5A34]/40 text-[#1F5A34]'
                            : 'border-[#111111]/25 text-[#111111]'
                      }`}
                    >
                      {o.orderStatus ?? 'placed'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(o)}
                      className="inline-flex h-7 items-center gap-1 border border-[#111111]/20 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] hover:bg-[#111111] hover:text-[#F2F0EB]"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Open</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Order Detail Drawer */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selected.orderRef}`}
          className="fixed inset-0 z-50 flex justify-end bg-[#080808]/65 backdrop-blur-sm"
          onClick={() => !saving && setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col bg-[#F2F0EB] text-[#111111]"
          >
            <div className="flex items-center justify-between border-b border-[#111111]/12 px-6 py-4">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                  {selected.createdAt}
                </p>
                <h2 className="font-display text-3xl font-bold uppercase leading-none">
                  {selected.orderRef}
                </h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6 text-xs">
              <div className="border border-[#111111]/15 bg-[#EAE6DE] px-4 py-3 text-[11px] text-[#3B3935]">
                <strong>Payment Status:</strong> {selected.paymentStatusLabel}
                <br />
                No payment gateway or automated refund integration is configured.
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="border border-[#111111]/12 p-4">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Customer
                  </p>
                  <p className="mt-2 font-medium">{selected.customerName}</p>
                  <p className="text-[#595651]">{selected.email}</p>
                  <p className="text-[#595651]">{selected.phone}</p>
                </div>
                <div className="border border-[#111111]/12 p-4">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Shipping Address
                  </p>
                  <p className="mt-2 leading-relaxed text-[#3B3935]">
                    {selected.shippingAddress?.line1}
                    {selected.shippingAddress?.line2 ? `, ${selected.shippingAddress.line2}` : ''}
                    <br />
                    {selected.shippingAddress?.city}, {selected.shippingAddress?.state}{' '}
                    {selected.shippingAddress?.postalCode}
                    <br />
                    {selected.shippingAddress?.country}
                  </p>
                </div>
              </div>

              {/* Line Items */}
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Items ({selected.itemsCount})
                </p>
                <div className="mt-2 divide-y divide-[#111111]/10 border border-[#111111]/12">
                  {(selected.items ?? []).map((item, idx) => (
                    <div key={`${item.sku}-${idx}`} className="flex items-center justify-between gap-3 p-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-12 w-10 border border-[#111111]/10 object-cover object-top"
                        />
                        <div>
                          <p className="font-medium">{item.name}</p>
                          <p className="font-mono-tabular text-[10px] text-[#595651]">
                            {item.sku} · {item.colorName} / {item.size} × {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tabular font-medium">
                        {formatInr(item.unitPriceInr * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-1 text-right font-mono-tabular">
                  <p className="text-[#595651]">Subtotal: {formatInr(selected.subtotalInr ?? selected.totalInr)}</p>
                  {(selected.discountInr ?? 0) > 0 && (
                    <p className="text-[#1F5A34]">
                      Discount {selected.promoCode ? `(${selected.promoCode})` : ''}: −{formatInr(selected.discountInr ?? 0)}
                    </p>
                  )}
                  <p className="text-[#595651]">Shipping ({selected.deliveryLabel}): {formatInr(selected.shippingInr ?? 0)}</p>
                  <p className="text-sm font-semibold text-[#111111]">Total: {formatInr(selected.totalInr)}</p>
                </div>
              </div>

              {/* Fulfillment Update Form */}
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-[#111111]/12 pt-5">
                <p className="font-display text-2xl font-bold uppercase leading-none">
                  Update Fulfillment
                </p>
                {error && (
                  <div className="border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-3 py-2 text-[#7A2E2A]">
                    {error}
                  </div>
                )}
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Order Status
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-3 uppercase outline-none"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                      Courier (Manual Entry)
                    </label>
                    <input
                      value={carrier}
                      onChange={(e) => setCarrier(e.target.value)}
                      placeholder="Optional"
                      className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                      Tracking Ref (Manual)
                    </label>
                    <input
                      value={tracking}
                      onChange={(e) => setTracking(e.target.value)}
                      placeholder="Unverified manual entry"
                      className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Internal Admin Notes
                  </label>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="mt-1 w-full border border-[#111111]/20 bg-transparent p-2.5 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 w-full bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] hover:bg-[#2A2A2A] disabled:opacity-50"
                >
                  {saving ? 'Updating…' : 'Save Order Update'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      <AdminConfirmModal
        open={confirmCancelOpen}
        title="Cancel Order"
        description={`Mark order ${selected?.orderRef} as cancelled? Confirm this action only when the customer or operations team has requested cancellation.`}
        confirmLabel="Cancel Order"
        busy={saving}
        onConfirm={() => void commitUpdate('cancelled')}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </div>
  );
}

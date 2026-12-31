import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Eye, Loader2, RefreshCw, Truck, X } from 'lucide-react';
import { formatInr } from '../../data/catalog';
import { OrderStatus, PreviewOrder } from '../../types';
import { adjustVariantInventory, updateOrderStatusAdmin } from '../../lib/adminStore';
import { adjustGiftCardAdmin, applyLoyaltyTransactionAdmin } from '../../lib/growthStore';
import { issueRazorpayRefundAdmin } from '../../lib/paymentClient';
import { auth } from '../../lib/firebase';
import { AdminConfirmModal } from './AdminConfirmModal';

interface AdminOrdersProps {
  orders: PreviewOrder[];
  onChanged: (msg: string) => Promise<void>;
}

interface ShippingStatusResponse {
  configured: boolean;
  providers: {
    shiprocket: { configured: boolean; pickupLocation: string };
    delhivery: { configured: boolean };
    bluedart: { configured: boolean };
  };
}

interface LiveTrackingEvent {
  timestamp: string;
  location: string;
  status: string;
  activity: string;
}

interface LiveTrackingResponse {
  provider: string;
  trackingNumber: string;
  currentStatus: string;
  courierName: string;
  expectedDelivery?: string;
  trackingUrl?: string;
  events: LiveTrackingEvent[];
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

  const [shippingStatus, setShippingStatus] = useState<ShippingStatusResponse | null>(null);
  const [creatingShipment, setCreatingShipment] = useState(false);
  const [shipmentMessage, setShipmentMessage] = useState<string | null>(null);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [liveTracking, setLiveTracking] = useState<LiveTrackingResponse | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/shipping/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ShippingStatusResponse | null) => setShippingStatus(d))
      .catch(() => setShippingStatus(null));
  }, []);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !creatingShipment && !confirmCancelOpen) {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, saving, creatingShipment, confirmCancelOpen]);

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
    setShipmentMessage(null);
    setLiveTracking(null);
    setTrackingError(null);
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

  const handleDeductOrderStock = async () => {
    if (!selected || !selected.items?.length) return;
    setSaving(true);
    setError(null);
    setShipmentMessage(null);
    try {
      for (const item of selected.items) {
        await adjustVariantInventory({
          productId: item.productId,
          colorId: item.colorId,
          size: item.size,
          delta: -Math.max(1, item.quantity),
          reason: 'order-fulfillment',
          note: `Deducted for order ${selected.orderRef}`,
        });
      }
      setShipmentMessage(`Inventory deducted atomically for ${selected.items.length} line item(s) on ${selected.orderRef}.`);
      await onChanged(`Stock deducted for order ${selected.orderRef}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to deduct inventory.');
    } finally {
      setSaving(false);
    }
  };

  const handleSettleOrderRedemptions = async () => {
    if (!selected || !selected.userId) return;
    setSaving(true);
    setError(null);
    setShipmentMessage(null);
    try {
      const done: string[] = [];
      if (selected.giftCardCode && selected.giftCardAppliedInr && selected.giftCardAppliedInr > 0) {
        await adjustGiftCardAdmin({
          code: selected.giftCardCode,
          deltaInr: -Math.abs(selected.giftCardAppliedInr),
          note: `Redeemed on order ${selected.orderRef}`,
        });
        done.push(`Gift card ${selected.giftCardCode} (−${formatInr(selected.giftCardAppliedInr)})`);
      }
      if (selected.loyaltyPointsApplied && selected.loyaltyPointsApplied > 0) {
        await applyLoyaltyTransactionAdmin({
          uid: selected.userId,
          type: 'redeem-fulfilled',
          points: -Math.abs(selected.loyaltyPointsApplied),
          description: `Redeemed on order ${selected.orderRef}`,
          sourceOrderRef: selected.orderRef,
          deterministicId: `order_redeem_${selected.orderRef}`,
        });
        done.push(`${selected.loyaltyPointsApplied} loyalty points`);
      }
      setShipmentMessage(
        done.length > 0
          ? `Ledger settled: ${done.join(' & ')}.`
          : 'No gift card or loyalty redemption attached to this order.'
      );
      await onChanged(`Ledger settled for ${selected.orderRef}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to settle gift card/loyalty ledger.');
    } finally {
      setSaving(false);
    }
  };

  const handleRefundOrder = async () => {
    if (!selected || !selected.userId || !selected.razorpayPaymentId) return;
    setSaving(true);
    setError(null);
    setShipmentMessage(null);
    try {
      const res = await issueRazorpayRefundAdmin({
        paymentId: selected.razorpayPaymentId,
        reason: `Admin refund for ${selected.orderRef}`,
      });
      await updateOrderStatusAdmin({
        userId: selected.userId,
        orderRef: selected.orderRef,
        status: 'cancelled',
        paymentStatusLabel: `Refunded (${res.refundId})`,
        refundId: res.refundId,
        adminNotes: [adminNotes, `Razorpay refund: ${res.refundId} (${formatInr(res.amountInr)})`]
          .filter(Boolean)
          .join(' | '),
      });
      setShipmentMessage(`Refund issued via Razorpay (${res.refundId} · ${formatInr(res.amountInr)}).`);
      await onChanged(`Order ${selected.orderRef} refunded (${res.refundId}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process refund.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateShiprocketShipment = async () => {
    if (!selected || !selected.userId) {
      setError('Order is missing owning customer UID.');
      return;
    }
    if (!shippingStatus?.providers.shiprocket.configured) {
      setError('Shiprocket is not configured on the server yet. Add SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD in server secrets.');
      return;
    }
    const addr = selected.shippingAddress;
    if (!addr?.line1 || !addr?.city || !addr?.state || !addr?.postalCode) {
      setError('Order shipping address is incomplete for courier dispatch.');
      return;
    }
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) {
      setError('Administrator sign-in expired. Please sign in again.');
      return;
    }
    setCreatingShipment(true);
    setError(null);
    setShipmentMessage(null);
    try {
      const resp = await fetch('/api/shipping/create-shipment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderRef: selected.orderRef,
          customerName: selected.customerName,
          email: selected.email,
          phone: selected.phone,
          addressLine1: addr.line1,
          addressLine2: addr.line2,
          city: addr.city,
          state: addr.state,
          postalCode: addr.postalCode,
          country: addr.country || 'India',
          paymentMethod: selected.paymentMethod ?? 'upi',
          subtotalInr: selected.subtotalInr ?? selected.totalInr,
          items: (selected.items ?? []).map((item) => ({
            sku: item.sku,
            name: item.name,
            units: item.quantity,
            sellingPriceInr: item.unitPriceInr,
          })),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        awbCode?: string;
        courierName?: string;
        shipmentId?: string;
        shiprocketOrderId?: string;
        awbAssigned?: boolean;
        note?: string;
      };
      if (!resp.ok) {
        setError(data.error || 'Shiprocket shipment creation failed.');
        return;
      }
      const nextCarrier = data.courierName || 'Shiprocket';
      const nextTracking = data.awbCode || carrier;
      setCarrier(nextCarrier);
      if (data.awbCode) {
        setTracking(data.awbCode);
        setNextStatus('shipped');
      }
      const note =
        data.note ||
        (data.awbCode
          ? `Shiprocket AWB ${data.awbCode} assigned (${nextCarrier}).`
          : `Shiprocket shipment #${data.shipmentId || data.shiprocketOrderId} created. Assign AWB in Shiprocket dashboard.`);
      setShipmentMessage(note);

      if (data.awbCode) {
        await updateOrderStatusAdmin({
          userId: selected.userId,
          orderRef: selected.orderRef,
          status: 'shipped',
          trackingCarrier: nextCarrier,
          trackingNumber: data.awbCode,
          adminNotes: [adminNotes, `Shiprocket ID: ${data.shipmentId || data.shiprocketOrderId}`]
            .filter(Boolean)
            .join(' | '),
        });
        await onChanged(`Shiprocket shipment created for ${selected.orderRef} (AWB ${data.awbCode}).`);
      } else {
        setAdminNotes((prev) =>
          [prev, `Shiprocket Order: ${data.shiprocketOrderId} / Shipment: ${data.shipmentId}`]
            .filter(Boolean)
            .join(' | ')
        );
        void nextTracking;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach shipping endpoint.');
    } finally {
      setCreatingShipment(false);
    }
  };

  const handleFetchLiveTracking = async () => {
    const awb = tracking.trim();
    if (!awb) {
      setTrackingError('Enter or assign a tracking / AWB number first.');
      return;
    }
    setTrackingBusy(true);
    setTrackingError(null);
    setLiveTracking(null);
    try {
      const resp = await fetch('/api/shipping/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackingNumber: awb, carrier }),
      });
      const data = (await resp.json().catch(() => ({}))) as LiveTrackingResponse & {
        error?: string;
      };
      if (!resp.ok) {
        setTrackingError(data.error || 'Unable to fetch live courier tracking.');
        return;
      }
      setLiveTracking(data);
    } catch {
      setTrackingError('Network error while checking courier status.');
    } finally {
      setTrackingBusy(false);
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
      {/* Live Shipping Aggregator Status Strip */}
      <div className="grid grid-cols-1 gap-px border border-[#111111]/12 bg-[#111111]/12 sm:grid-cols-3 text-xs">
        {[
          { label: 'Shiprocket', ready: Boolean(shippingStatus?.providers.shiprocket.configured), note: 'Create order + AWB + track' },
          { label: 'Delhivery', ready: Boolean(shippingStatus?.providers.delhivery.configured), note: 'Live waybill tracking' },
          { label: 'Blue Dart', ready: Boolean(shippingStatus?.providers.bluedart.configured), note: 'Live AWB tracking hook' },
        ].map((p) => (
          <div key={p.label} className="flex items-center justify-between bg-[#F2F0EB] px-4 py-3">
            <div>
              <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111]">
                {p.label}
              </p>
              <p className="text-[11px] text-[#595651]">{p.note}</p>
            </div>
            <span
              className={`border px-2 py-0.5 font-mono-tabular text-[10px] uppercase ${
                p.ready
                  ? 'border-[#1F5A34]/45 text-[#1F5A34]'
                  : 'border-[#111111]/20 text-[#595651]'
              }`}
            >
              {p.ready ? 'Connected' : 'Unconfigured'}
            </span>
          </div>
        ))}
      </div>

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
          onClick={() => !saving && !creatingShipment && setSelected(null)}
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
              <div className="space-y-1 border border-[#111111]/15 bg-[#EAE6DE] px-4 py-3 text-[11px] text-[#3B3935]">
                <p>
                  <strong>Payment Status:</strong> {selected.paymentStatusLabel}
                </p>
                {selected.razorpayOrderId && (
                  <p className="font-mono-tabular text-[10px]">
                    Razorpay Order: {selected.razorpayOrderId}
                  </p>
                )}
                {selected.razorpayPaymentId && (
                  <p className="font-mono-tabular text-[10px]">
                    Razorpay Payment: {selected.razorpayPaymentId}
                  </p>
                )}
                {selected.refundId && (
                  <p className="font-mono-tabular text-[10px] text-[#7A2E2A]">
                    Refund ID: {selected.refundId}
                  </p>
                )}
                {selected.giftCardCode && (selected.giftCardAppliedInr ?? 0) > 0 && (
                  <p className="font-mono-tabular text-[10px]">
                    Gift Card Held: {selected.giftCardCode} (−{formatInr(selected.giftCardAppliedInr ?? 0)})
                  </p>
                )}
                {(selected.loyaltyPointsApplied ?? 0) > 0 && (
                  <p className="font-mono-tabular text-[10px]">
                    Loyalty Held: {selected.loyaltyPointsApplied} pts (−{formatInr(selected.loyaltyDiscountInr ?? 0)})
                  </p>
                )}
                {!selected.razorpayPaymentId && (
                  <p className="text-[10px] text-[#595651]">
                    {selected.paymentMethod === 'cod'
                      ? 'Cash on Delivery order — collect payment upon courier arrival.'
                      : 'Recorded without online Razorpay capture (gift card settlement or preview order).'}
                  </p>
                )}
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

              {/* Live Courier Dispatch & Tracking */}
              <div className="space-y-3 border border-[#111111]/15 bg-[#EAE6DE]/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111]">
                    <Truck className="h-3.5 w-3.5" />
                    <span>Live Shipping Aggregator</span>
                  </p>
                  <span className="font-mono-tabular text-[10px] uppercase text-[#595651]">
                    {shippingStatus?.configured ? 'API Ready' : 'Not Configured'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={
                      creatingShipment ||
                      !shippingStatus?.providers.shiprocket.configured ||
                      selected.orderStatus === 'cancelled'
                    }
                    onClick={() => void handleCreateShiprocketShipment()}
                    className="inline-flex h-9 items-center gap-1.5 bg-[#111111] px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB] hover:bg-[#2A2A2A] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {creatingShipment ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Truck className="h-3.5 w-3.5" />}
                    <span>Create Shiprocket Shipment</span>
                  </button>
                  <button
                    type="button"
                    disabled={trackingBusy || !tracking.trim()}
                    onClick={() => void handleFetchLiveTracking()}
                    className="inline-flex h-9 items-center gap-1.5 border border-[#111111]/25 bg-[#F2F0EB] px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-45"
                  >
                    {trackingBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    <span>Check Live Tracking</span>
                  </button>
                </div>
                {!shippingStatus?.configured && (
                  <p className="text-[11px] leading-relaxed text-[#595651]">
                    No courier credentials set yet. Add <span className="font-mono-tabular">SHIPROCKET_EMAIL</span> + <span className="font-mono-tabular">SHIPROCKET_PASSWORD</span>, <span className="font-mono-tabular">DELHIVERY_API_TOKEN</span>, or Blue Dart keys in server secrets. VANTA never fabricates AWBs.
                  </p>
                )}
                {shipmentMessage && (
                  <p className="border border-[#1F5A34]/35 bg-[#E9F2EC] px-3 py-2 text-[11px] text-[#1F5A34]">
                    {shipmentMessage}
                  </p>
                )}
                {trackingError && (
                  <p className="border border-[#7A2E2A]/35 bg-[#F8EAE8] px-3 py-2 text-[11px] text-[#7A2E2A]">
                    {trackingError}
                  </p>
                )}
                {liveTracking && (
                  <div className="space-y-2 border-t border-[#111111]/12 pt-3 text-[11px]">
                    <p className="font-semibold text-[#111111]">
                      {liveTracking.courierName} ({liveTracking.provider}) · {liveTracking.currentStatus}
                    </p>
                    {liveTracking.expectedDelivery && (
                      <p className="text-[#595651]">ETA: {liveTracking.expectedDelivery}</p>
                    )}
                    {liveTracking.events.length > 0 && (
                      <ul className="max-h-36 space-y-1.5 overflow-y-auto border border-[#111111]/12 bg-[#F2F0EB] p-2.5">
                        {liveTracking.events.slice(0, 10).map((ev, i) => (
                          <li key={`${ev.timestamp}-${i}`} className="border-b border-[#111111]/8 pb-1 last:border-0 last:pb-0">
                            <span className="font-mono-tabular text-[10px] text-[#595651]">{ev.timestamp}</span>{' '}
                            <span className="font-medium text-[#111111]">{ev.activity || ev.status}</span>
                            {ev.location ? <span className="text-[#595651]"> · {ev.location}</span> : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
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
                      Courier Name
                    </label>
                    <input
                      value={carrier}
                      onChange={(e) => setCarrier(e.target.value)}
                      placeholder="e.g. Delhivery, Blue Dart, Shiprocket"
                      className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                      Tracking / AWB Ref
                    </label>
                    <input
                      value={tracking}
                      onChange={(e) => setTracking(e.target.value)}
                      placeholder="Real courier AWB / waybill"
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

              {/* Operations: Stock Deduction, Redemption Settlement & Razorpay Refund */}
              <div className="space-y-2.5 border-t border-[#111111]/12 pt-5">
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Inventory, Ledger & Refunds
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDeductOrderStock()}
                    className="h-9 border border-[#111111]/30 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-50"
                  >
                    Deduct Order Stock
                  </button>
                  {(selected.giftCardCode || (selected.loyaltyPointsApplied ?? 0) > 0) && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSettleOrderRedemptions()}
                      className="h-9 border border-[#111111]/30 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-50"
                    >
                      Settle Gift Card / Points
                    </button>
                  )}
                  {selected.razorpayPaymentId && !selected.refundId && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRefundOrder()}
                      className="h-9 border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7A2E2A] hover:bg-[#7A2E2A] hover:text-[#F2F0EB] disabled:opacity-50"
                    >
                      Issue Razorpay Refund
                    </button>
                  )}
                </div>
                {selected.razorpayPaymentId && (
                  <p className="font-mono-tabular text-[10px] text-[#595651]">
                    Razorpay Payment: {selected.razorpayPaymentId}
                    {selected.refundId ? ` · Refund: ${selected.refundId}` : ''}
                  </p>
                )}
              </div>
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

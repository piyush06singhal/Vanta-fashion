import { FormEvent, useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { formatInr } from '../../data/catalog';
import { Product, PromotionCampaignStatus, PromotionEligibility, PromotionRecord, StoreCollection } from '../../types';
import {
  deletePromotionAdmin,
  sanitizePromoCode,
  savePromotionAdmin,
} from '../../lib/adminStore';
import { getEffectivePromotionStatus } from '../../utils/commerce';
import { AdminConfirmModal } from './AdminConfirmModal';

interface AdminPromotionsProps {
  promotions: PromotionRecord[];
  products?: Product[];
  collections?: StoreCollection[];
  onChanged: (msg: string) => Promise<void>;
}

export function AdminPromotions({
  promotions,
  products = [],
  collections = [],
  onChanged,
}: AdminPromotionsProps) {
  const [editing, setEditing] = useState<PromotionRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PromotionRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openNew = () => {
    setError(null);
    setIsNew(true);
    setEditing({
      code: '',
      label: '',
      discountType: 'percent',
      discountValue: 10,
      minOrderInr: 5000,
      maxDiscountInr: 2500,
      maxUses: 100,
      usedCount: 0,
      startsAt: '',
      expiresAt: '',
      productIds: [],
      collectionIds: [],
      customerEligibility: 'all',
      stackable: false,
      campaignStatus: 'active',
      active: true,
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      const code = sanitizePromoCode(editing.code);
      await savePromotionAdmin({ ...editing, code });
      setEditing(null);
      await onChanged(`Saved promotion code ${code}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save promotion.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePromotionAdmin(deleteTarget.code);
      setDeleteTarget(null);
      await onChanged(`Deleted promo code ${deleteTarget.code}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete promotion.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#111111]/12 pb-4 sm:flex-row sm:items-center">
        <p className="max-w-2xl text-xs text-[#595651]">
          Promotions are validated against Firestore at Bag and Checkout. Single-code lookup is permitted while the full list remains restricted to administrators. Atomic payment-time quota increment requires a server function once a live payment gateway is connected.
        </p>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex h-10 shrink-0 items-center gap-2 bg-[#111111] px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Code</span>
        </button>
      </div>

      {promotions.length === 0 ? (
        <div className="border border-[#111111]/12 py-14 text-center text-sm text-[#595651]">
          No promotion codes configured yet.
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#111111]/12">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Label</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3 text-right">Min Order</th>
                <th className="px-4 py-3 text-right">Uses</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {promotions.map((p) => (
                <tr key={p.code}>
                  <td className="px-4 py-3 font-mono-tabular font-semibold">{p.code}</td>
                  <td className="px-4 py-3">{p.label}</td>
                  <td className="px-4 py-3 font-mono-tabular">
                    {p.discountType === 'percent' ? `${p.discountValue}%` : formatInr(p.discountValue)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular">
                    {formatInr(p.minOrderInr)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular">
                    {p.usedCount}{p.maxUses ? ` / ${p.maxUses}` : ''}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[#595651]">
                    {p.startsAt ? `${p.startsAt} → ` : ''}{p.expiresAt || 'No expiry'}
                  </td>
                  <td className="px-4 py-3">
                    {(() => {
                      const st = getEffectivePromotionStatus(p);
                      return (
                        <span
                          className={`border px-2 py-0.5 font-mono-tabular text-[10px] uppercase ${
                            st === 'active'
                              ? 'border-[#1F5A34]/40 text-[#1F5A34]'
                              : st === 'expired'
                                ? 'border-[#7A2E2A]/40 text-[#7A2E2A]'
                                : 'border-[#111111]/25 text-[#595651]'
                          }`}
                        >
                          {st}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setIsNew(false);
                          setEditing({ ...p });
                        }}
                        className="border border-[#111111]/20 p-1.5 hover:bg-[#111111] hover:text-[#F2F0EB]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        className="border border-[#7A2E2A]/30 p-1.5 text-[#7A2E2A] hover:bg-[#7A2E2A] hover:text-[#F2F0EB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/70 p-4 backdrop-blur-sm"
          onClick={() => !saving && setEditing(null)}
        >
          <form
            onSubmit={(e) => void handleSave(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md border border-[#111111]/20 bg-[#F2F0EB] p-7 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#111111]/12 pb-3">
              <h3 className="font-display text-2xl font-bold uppercase leading-none">
                {isNew ? 'Create Promotion' : `Edit ${editing.code}`}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            {error && (
              <div className="mt-4 border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-3 py-2 text-[#7A2E2A]">
                {error}
              </div>
            )}
            <div className="mt-4 space-y-4">
              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Code (A–Z, 0–9)
                </label>
                <input
                  required
                  disabled={!isNew}
                  value={editing.code}
                  onChange={(e) => setEditing({ ...editing, code: sanitizePromoCode(e.target.value) })}
                  className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular uppercase disabled:opacity-50"
                  placeholder="ARCHIVE10"
                />
              </div>
              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Label
                </label>
                <input
                  required
                  value={editing.label}
                  onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                  className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3"
                  placeholder="Archive 04 Launch Offer"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Type
                  </label>
                  <select
                    value={editing.discountType}
                    onChange={(e) =>
                      setEditing({ ...editing, discountType: e.target.value as 'percent' | 'fixed' })
                    }
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2 uppercase"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="fixed">Fixed (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Value
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={editing.discountType === 'percent' ? 90 : undefined}
                    value={editing.discountValue}
                    onChange={(e) => setEditing({ ...editing, discountValue: Number(e.target.value) })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Min Order (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editing.minOrderInr}
                    onChange={(e) => setEditing({ ...editing, minOrderInr: Number(e.target.value) })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Usage Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editing.maxUses ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        maxUses: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular"
                    placeholder="Unlimited"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Start Date (optional)
                  </label>
                  <input
                    type="date"
                    value={editing.startsAt ?? ''}
                    onChange={(e) => setEditing({ ...editing, startsAt: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Expiry Date (optional)
                  </label>
                  <input
                    type="date"
                    value={editing.expiresAt ?? ''}
                    onChange={(e) => setEditing({ ...editing, expiresAt: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Eligibility
                  </label>
                  <select
                    value={editing.customerEligibility ?? 'all'}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        customerEligibility: e.target.value as PromotionEligibility,
                      })
                    }
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2 uppercase"
                  >
                    <option value="all">All Customers</option>
                    <option value="new">New Only</option>
                    <option value="returning">Returning Only</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Campaign Status
                  </label>
                  <select
                    value={editing.campaignStatus ?? 'active'}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        campaignStatus: e.target.value as PromotionCampaignStatus,
                      })
                    }
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2 uppercase"
                  >
                    <option value="draft">Draft</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                  </select>
                </div>
              </div>
              {(products.length > 0 || collections.length > 0) && (
                <div className="grid grid-cols-1 gap-3 border-t border-[#111111]/10 pt-3">
                  {collections.length > 0 && (
                    <div>
                      <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                        Restrict to Collection (optional)
                      </label>
                      <select
                        value={editing.collectionIds?.[0] ?? ''}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            collectionIds: e.target.value ? [e.target.value] : [],
                          })
                        }
                        className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2"
                      >
                        <option value="">All Collections</option>
                        {collections.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  {products.length > 0 && (
                    <div>
                      <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                        Restrict to Product (optional)
                      </label>
                      <select
                        value={editing.productIds?.[0] ?? ''}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            productIds: e.target.value ? [e.target.value] : [],
                          })
                        }
                        className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2"
                      >
                        <option value="">All Products</option>
                        {products.map((pr) => (
                          <option key={pr.id} value={pr.id}>{pr.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 uppercase tracking-[0.12em]">
                  <input
                    type="checkbox"
                    checked={editing.active}
                    onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                  />
                  <span>Active</span>
                </label>
                <label className="inline-flex items-center gap-2 uppercase tracking-[0.12em]">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.stackable)}
                    onChange={(e) => setEditing({ ...editing, stackable: e.target.checked })}
                  />
                  <span>Allow Stacking</span>
                </label>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="h-10 flex-1 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]"
              >
                {saving ? 'Saving…' : 'Save Code'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-10 border border-[#111111]/25 px-4 text-[11px] font-semibold uppercase tracking-[0.18em]"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Promotion Code"
        description={`Delete promotion code "${deleteTarget?.code}"? Customers will no longer be able to apply it at checkout.`}
        confirmLabel="Delete Code"
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

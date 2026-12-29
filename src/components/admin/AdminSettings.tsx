import { FormEvent, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { AdminUserRecord, StoreSettings } from '../../types';
import {
  removeAdminUser,
  saveAdminUser,
  saveStoreSettingsAdmin,
} from '../../lib/adminStore';
import { BOOTSTRAP_ADMIN_EMAIL } from '../../data/storeDefaults';
import { AdminConfirmModal } from './AdminConfirmModal';

interface AdminSettingsProps {
  settings: StoreSettings;
  adminEmail: string;
  adminRole: string;
  isSuperAdmin: boolean;
  adminUsers: AdminUserRecord[];
  onChanged: (msg: string) => Promise<void>;
}

export function AdminSettings({
  settings,
  adminEmail,
  adminRole,
  isSuperAdmin,
  adminUsers,
  onChanged,
}: AdminSettingsProps) {
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newUid, setNewUid] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'manager' | 'staff'>('manager');
  const [revokeTarget, setRevokeTarget] = useState<AdminUserRecord | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await saveStoreSettingsAdmin(draft);
      await onChanged('Store settings updated and synced to storefront.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!newUid.trim() || !newEmail.trim() || !newName.trim()) {
      setError('Firebase UID, email, and full name are required to grant admin access.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveAdminUser({
        uid: newUid.trim(),
        email: newEmail.trim(),
        fullName: newName.trim(),
        role: newRole,
        active: true,
      });
      setNewUid('');
      setNewEmail('');
      setNewName('');
      await onChanged(`Admin access granted to ${newEmail.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save admin record.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setSaving(true);
    try {
      await removeAdminUser(revokeTarget.uid, revokeTarget.email);
      setRevokeTarget(null);
      await onChanged(`Removed admin access for ${revokeTarget.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove admin record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <div className="border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-4 py-3 text-xs text-[#7A2E2A]">
          {error}
        </div>
      )}

      {/* Store Settings */}
      <form
        onSubmit={(e) => void handleSaveSettings(e)}
        className="border border-[#111111]/12 p-6 text-xs"
      >
        <div className="border-b border-[#111111]/12 pb-3">
          <h2 className="font-display text-2xl font-bold uppercase leading-none">
            Store Configuration
          </h2>
          <p className="mt-1 text-[#595651]">
            Shipping thresholds and rates sync directly to Bag &amp; Checkout.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Store Name
            </label>
            <input
              value={draft.storeName}
              onChange={(e) => setDraft({ ...draft, storeName: e.target.value })}
              className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
            />
          </div>
          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Tagline
            </label>
            <input
              value={draft.tagline}
              onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
              className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
            />
          </div>
          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Support Email
            </label>
            <input
              type="email"
              value={draft.supportEmail}
              onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })}
              className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
            />
          </div>
          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Headquarters
            </label>
            <input
              value={draft.headquarters}
              onChange={(e) => setDraft({ ...draft, headquarters: e.target.value })}
              className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
            />
          </div>
          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Currency (Locked)
            </label>
            <input
              disabled
              value={draft.currency}
              className="mt-1 h-9 w-full border border-[#111111]/15 bg-[#EAE6DE] px-3 font-mono-tabular opacity-75"
            />
          </div>
          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Default Low-Stock Threshold
            </label>
            <input
              type="number"
              min={0}
              value={draft.lowStockDefaultThreshold}
              onChange={(e) =>
                setDraft({ ...draft, lowStockDefaultThreshold: Number(e.target.value) })
              }
              className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
            />
          </div>
          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Free Standard Shipping Over (₹)
            </label>
            <input
              type="number"
              min={0}
              value={draft.freeShippingThresholdInr}
              onChange={(e) =>
                setDraft({ ...draft, freeShippingThresholdInr: Number(e.target.value) })
              }
              className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
            />
          </div>
          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              Standard / Priority Shipping (₹)
            </label>
            <div className="mt-1 flex gap-2">
              <input
                type="number"
                min={0}
                value={draft.standardShippingInr}
                onChange={(e) =>
                  setDraft({ ...draft, standardShippingInr: Number(e.target.value) })
                }
                className="h-9 w-1/2 border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
                placeholder="450"
              />
              <input
                type="number"
                min={0}
                value={draft.expressShippingInr}
                onChange={(e) =>
                  setDraft({ ...draft, expressShippingInr: Number(e.target.value) })
                }
                className="h-9 w-1/2 border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
                placeholder="750"
              />
            </div>
          </div>
          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              GST / Tax Rate (%)
            </label>
            <input
              type="number"
              min={0}
              max={40}
              step={0.5}
              value={draft.taxRatePercent}
              onChange={(e) => setDraft({ ...draft, taxRatePercent: Number(e.target.value) })}
              className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 uppercase tracking-[0.12em]">
              <input
                type="checkbox"
                checked={draft.taxInclusive}
                onChange={(e) => setDraft({ ...draft, taxInclusive: e.target.checked })}
              />
              <span>Prices include GST</span>
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-6 h-10 bg-[#111111] px-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] hover:bg-[#2A2A2A] disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Store Settings'}
        </button>
      </form>

      {/* Admin Account & Team */}
      <section className="border border-[#111111]/12 p-6 text-xs">
        <div className="border-b border-[#111111]/12 pb-3">
          <h2 className="font-display text-2xl font-bold uppercase leading-none">
            Administrator Access
          </h2>
          <p className="mt-1 text-[#595651]">
            Signed in as <strong>{adminEmail}</strong> ({adminRole}). Bootstrap owner:{' '}
            <span className="font-mono-tabular">{BOOTSTRAP_ADMIN_EMAIL}</span>.
          </p>
        </div>

        <div className="mt-4 divide-y divide-[#111111]/10 border border-[#111111]/12">
          <div className="flex items-center justify-between p-3 bg-[#EAE6DE]">
            <div>
              <p className="font-medium">Bootstrap Super-Admin</p>
              <p className="font-mono-tabular text-[11px] text-[#595651]">
                {BOOTSTRAP_ADMIN_EMAIL}
              </p>
            </div>
            <span className="border border-[#111111]/30 px-2 py-0.5 font-mono-tabular text-[10px] uppercase">
              super-admin
            </span>
          </div>
          {adminUsers.map((adm) => (
            <div key={adm.uid} className="flex items-center justify-between p-3">
              <div>
                <p className="font-medium">{adm.fullName}</p>
                <p className="font-mono-tabular text-[11px] text-[#595651]">
                  {adm.email} · {adm.uid}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="border border-[#111111]/20 px-2 py-0.5 font-mono-tabular text-[10px] uppercase">
                  {adm.role}
                </span>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setRevokeTarget(adm)}
                    className="border border-[#7A2E2A]/30 p-1.5 text-[#7A2E2A] hover:bg-[#7A2E2A] hover:text-[#F2F0EB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {isSuperAdmin && (
          <form onSubmit={(e) => void handleAddAdmin(e)} className="mt-5 space-y-3 border-t border-[#111111]/12 pt-5">
            <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651]">
              Grant Additional Admin Role (Super-Admin Only)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                required
                value={newUid}
                onChange={(e) => setNewUid(e.target.value)}
                placeholder="Firebase Auth UID"
                className="h-9 border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
              />
              <input
                required
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Verified Email"
                className="h-9 border border-[#111111]/20 bg-transparent px-3 outline-none"
              />
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full Name"
                className="h-9 border border-[#111111]/20 bg-transparent px-3 outline-none"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'manager' | 'staff')}
                className="h-9 border border-[#111111]/20 bg-[#F2F0EB] px-3 uppercase outline-none"
              >
                <option value="manager">Manager</option>
                <option value="staff">Staff</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-9 border border-[#111111] px-5 text-[10px] font-semibold uppercase tracking-[0.18em] hover:bg-[#111111] hover:text-[#F2F0EB]"
            >
              Grant Role
            </button>
          </form>
        )}
      </section>

      <AdminConfirmModal
        open={Boolean(revokeTarget)}
        title="Revoke Admin Access"
        description={`Remove administrator permissions for ${revokeTarget?.email}?`}
        confirmLabel="Revoke Access"
        busy={saving}
        onConfirm={() => void handleRevoke()}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}

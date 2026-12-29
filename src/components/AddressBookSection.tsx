import { FormEvent, useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { CustomerAddress } from '../types';
import { INDIAN_STATES } from '../utils/commerce';

interface AddressBookSectionProps {
  addresses: CustomerAddress[];
  isVerified: boolean;
  onSaveAddress: (
    address: Omit<CustomerAddress, 'id' | 'userId'>,
    existingId?: string
  ) => Promise<CustomerAddress[]>;
  onDeleteAddress: (addressId: string) => Promise<CustomerAddress[]>;
  onSetDefault: (addressId: string) => Promise<CustomerAddress[]>;
}

const EMPTY_FORM = {
  label: '',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
  isDefault: false,
};

export function AddressBookSection({
  addresses,
  isVerified,
  onSaveAddress,
  onDeleteAddress,
  onSetDefault,
}: AddressBookSectionProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const openNew = () => {
    setError(null);
    setFeedback(null);
    setEditingId(null);
    setForm({ ...EMPTY_FORM, isDefault: addresses.length === 0 });
    setFormOpen(true);
  };

  const openEdit = (addr: CustomerAddress) => {
    setError(null);
    setFeedback(null);
    setEditingId(addr.id);
    setForm({
      label: addr.label ?? '',
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 ?? '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country || 'India',
      isDefault: addr.isDefault,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!isVerified) {
      setError('Verify your email address before saving addresses.');
      return;
    }

    const phoneDigits = form.phone.replace(/\D/g, '');
    if (form.fullName.trim().length < 2) {
      setError('Recipient full name is required.');
      return;
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 13) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (form.line1.trim().length < 5) {
      setError('Please enter a complete street address.');
      return;
    }
    if (!form.city.trim() || !form.state.trim()) {
      setError('City and state are required.');
      return;
    }
    const pin = form.postalCode.replace(/\s+/g, '');
    if (form.country.trim().toLowerCase() === 'india' && !/^\d{6}$/.test(pin)) {
      setError('Enter a valid 6-digit Indian PIN code.');
      return;
    }

    setBusy(true);
    try {
      await onSaveAddress(
        {
          label: form.label.trim(),
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          line1: form.line1.trim(),
          line2: form.line2.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          postalCode: pin,
          country: form.country.trim() || 'India',
          isDefault: form.isDefault,
        },
        editingId ?? undefined
      );
      setFormOpen(false);
      setEditingId(null);
      setFeedback(editingId ? 'Address updated.' : 'Address saved to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await onDeleteAddress(id);
      setFeedback('Address removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove address.');
    } finally {
      setBusy(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await onSetDefault(id);
      setFeedback('Default delivery address updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update default address.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'mt-1.5 w-full border-b border-[#111111]/30 bg-transparent py-2 text-sm text-[#111111] placeholder-[#595651]/60 outline-none focus:border-[#111111]';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#111111]/14 pb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
            Delivery Book
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
            Saved Addresses
          </h2>
        </div>
        {!formOpen && (
          <button
            type="button"
            disabled={!isVerified}
            onClick={openNew}
            className="inline-flex h-10 items-center gap-2 bg-[#111111] px-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A] disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Address</span>
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="border border-[#7A2E2A]/40 bg-[#F8EAE8] px-5 py-3 text-xs font-medium text-[#6A2E2A]"
        >
          {error}
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className="border border-[#111111]/25 bg-[#EAE6DE] px-5 py-3 text-xs text-[#111111]"
        >
          {feedback}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-5 border border-[#111111]/18 bg-[#EAE6DE] p-6 md:p-8"
        >
          <h3 className="font-display text-2xl font-bold uppercase text-[#111111]">
            {editingId ? 'Edit Address' : 'New Delivery Address'}
          </h3>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                Label (Optional)
              </label>
              <input
                type="text"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="Home / Studio"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                Full Name *
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Aarav Mehta"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                Phone Number *
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                Country
              </label>
              <input
                type="text"
                value={form.country}
                readOnly
                className={`${inputClass} text-[#595651]`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                Address Line *
              </label>
              <input
                type="text"
                value={form.line1}
                onChange={(e) => setForm({ ...form, line1: e.target.value })}
                placeholder="Flat, Building, Street"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                Apartment / Landmark (Optional)
              </label>
              <input
                type="text"
                value={form.line2}
                onChange={(e) => setForm({ ...form, line2: e.target.value })}
                placeholder="Floor, Area, Nearby Landmark"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                City *
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Mumbai"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                State *
              </label>
              <select
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className={`${inputClass} cursor-pointer`}
              >
                <option value="">Select state</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                PIN / Postal Code *
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                placeholder="400001"
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#111111]">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                  className="h-4 w-4 accent-[#111111]"
                />
                <span>Set as default delivery address</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={busy}
              className="h-11 bg-[#111111] px-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save Address'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="h-11 border border-[#111111]/25 px-6 text-[11px] font-medium uppercase tracking-[0.18em] text-[#111111]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {addresses.length === 0 && !formOpen ? (
        <div className="border-t border-b border-[#111111]/14 py-14">
          <p className="font-display text-3xl font-bold uppercase text-[#111111]">
            No saved addresses.
          </p>
          <p className="mt-2 max-w-md text-sm text-[#595651]">
            Save a delivery address here for quick selection during checkout.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {addresses.map((addr) => (
            <article
              key={addr.id}
              className={`flex flex-col justify-between border p-6 ${
                addr.isDefault
                  ? 'border-[#111111] bg-[#EAE6DE]'
                  : 'border-[#111111]/18'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#595651]">
                    {addr.label || 'Delivery Address'}
                  </span>
                  {addr.isDefault && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111]">
                      <Check className="h-3 w-3" />
                      <span>Default</span>
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm font-semibold text-[#111111]">
                  {addr.fullName}
                </p>
                <div className="mt-1.5 space-y-0.5 text-sm text-[#3B3935]">
                  <p>{addr.line1}</p>
                  {addr.line2 && <p>{addr.line2}</p>}
                  <p>
                    {addr.city}, {addr.state}{' '}
                    <span className="font-mono-tabular">{addr.postalCode}</span>
                  </p>
                  <p>{addr.country}</p>
                  <p className="font-mono-tabular pt-1 text-xs text-[#595651]">
                    {addr.phone}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-[#111111]/12 pt-4 text-[10px] font-medium uppercase tracking-[0.16em]">
                {!addr.isDefault && (
                  <button
                    type="button"
                    disabled={busy || !isVerified}
                    onClick={() => handleSetDefault(addr.id)}
                    className="text-[#111111] underline underline-offset-4 hover:opacity-65 disabled:opacity-40"
                  >
                    Set Default
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy || !isVerified}
                  onClick={() => openEdit(addr)}
                  className="inline-flex items-center gap-1 text-[#595651] hover:text-[#111111] disabled:opacity-40"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  disabled={busy || !isVerified}
                  onClick={() => handleDelete(addr.id)}
                  className="inline-flex items-center gap-1 text-[#595651] hover:text-[#6A2E2A] disabled:opacity-40"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Delete</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

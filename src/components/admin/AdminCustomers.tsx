import { useMemo, useState } from 'react';
import { Download, Eye, Trash2, X } from 'lucide-react';
import { formatInr } from '../../data/catalog';
import { NewsletterSubscriber, PreviewOrder, UserProfile } from '../../types';
import {
  deleteNewsletterSubscriberAdmin,
  updateNewsletterSubscriberStatusAdmin,
} from '../../lib/newsletterStore';

interface AdminCustomersProps {
  customers: UserProfile[];
  orders: PreviewOrder[];
  subscribers: NewsletterSubscriber[];
  onChanged: (msg: string) => Promise<void>;
}

interface CustomerRow extends UserProfile {
  orderCount: number;
  totalSpentInr: number;
  customerOrders: PreviewOrder[];
}

export function AdminCustomers({
  customers,
  orders,
  subscribers,
  onChanged,
}: AdminCustomersProps) {
  const [tab, setTab] = useState<'accounts' | 'newsletter'>('accounts');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CustomerRow | null>(null);
  const [busySubId, setBusySubId] = useState<string | null>(null);
  const [subError, setSubError] = useState<string | null>(null);

  const enriched = useMemo<CustomerRow[]>(() => {
    return customers.map((c) => {
      const customerOrders = orders.filter((o) => o.userId === c.uid);
      const totalSpentInr = customerOrders
        .filter((o) => o.orderStatus !== 'cancelled')
        .reduce((sum, o) => sum + Number(o.totalInr || 0), 0);
      return {
        ...c,
        orderCount: customerOrders.length,
        totalSpentInr,
        customerOrders,
      };
    });
  }, [customers, orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return enriched;
    return enriched.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone ?? '').toLowerCase().includes(q)
    );
  }, [enriched, search]);

  const filteredSubscribers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter(
      (s) => s.email.toLowerCase().includes(q) || s.source.toLowerCase().includes(q)
    );
  }, [subscribers, search]);

  const activeSubscriberCount = subscribers.filter((s) => s.status === 'subscribed').length;

  const handleToggleSubscriberStatus = async (sub: NewsletterSubscriber) => {
    setBusySubId(sub.id);
    setSubError(null);
    const next = sub.status === 'subscribed' ? 'unsubscribed' : 'subscribed';
    try {
      await updateNewsletterSubscriberStatusAdmin(sub.id, next);
      await onChanged(`Updated ${sub.email} to ${next}.`);
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Unable to update subscriber.');
    } finally {
      setBusySubId(null);
    }
  };

  const handleDeleteSubscriber = async (sub: NewsletterSubscriber) => {
    setBusySubId(sub.id);
    setSubError(null);
    try {
      await deleteNewsletterSubscriberAdmin(sub.id);
      await onChanged(`Removed newsletter subscriber ${sub.email}.`);
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Unable to delete subscriber.');
    } finally {
      setBusySubId(null);
    }
  };

  const handleExportCsv = () => {
    const header = ['email', 'status', 'source', 'consent', 'subscribedAt'];
    const rows = filteredSubscribers.map((s) => [
      s.email,
      s.status,
      s.source,
      s.consent ? 'true' : 'false',
      s.subscribedAt ?? '',
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vanta-newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111111]/12 pb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('accounts');
              setSearch('');
            }}
            className={`h-9 border px-4 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors ${
              tab === 'accounts'
                ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                : 'border-[#111111]/20 text-[#595651] hover:text-[#111111]'
            }`}
          >
            Registered Accounts ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('newsletter');
              setSearch('');
            }}
            className={`h-9 border px-4 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors ${
              tab === 'newsletter'
                ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                : 'border-[#111111]/20 text-[#595651] hover:text-[#111111]'
            }`}
          >
            Newsletter Subscribers ({activeSubscriberCount}/{subscribers.length})
          </button>
        </div>

        {tab === 'newsletter' && filteredSubscribers.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 border border-[#111111]/25 px-3.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3 border-b border-[#111111]/12 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            tab === 'accounts'
              ? 'Search customer name, email, or phone…'
              : 'Search subscriber email or source…'
          }
          className="h-10 max-w-md flex-1 border border-[#111111]/20 bg-transparent px-3 text-sm outline-none focus:border-[#111111]"
        />
        <span className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#595651]">
          {tab === 'accounts'
            ? `${filtered.length} registered ${filtered.length === 1 ? 'account' : 'accounts'}`
            : `${filteredSubscribers.length} saved in Firestore`}
        </span>
      </div>

      {subError && (
        <div className="border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-4 py-3 text-xs text-[#7A2E2A]">
          {subError}
        </div>
      )}

      {tab === 'newsletter' ? (
        filteredSubscribers.length === 0 ? (
          <div className="border border-[#111111]/12 py-14 text-center text-sm text-[#595651]">
            No newsletter subscribers recorded in Firestore yet.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#111111]/12">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                <tr>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Subscribed</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/8">
                {filteredSubscribers.map((sub) => (
                  <tr key={sub.id}>
                    <td className="px-4 py-3 font-medium text-[#111111]">{sub.email}</td>
                    <td className="px-4 py-3 font-mono-tabular uppercase text-[10px] text-[#595651]">
                      {sub.source}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`border px-2 py-0.5 font-mono-tabular text-[10px] uppercase ${
                          sub.status === 'subscribed'
                            ? 'border-[#1F5A34]/45 text-[#1F5A34]'
                            : 'border-[#111111]/20 text-[#595651]'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[11px] text-[#595651]">
                      {sub.subscribedAt || '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busySubId === sub.id}
                          onClick={() => void handleToggleSubscriberStatus(sub)}
                          className="h-7 border border-[#111111]/20 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-40"
                        >
                          {sub.status === 'subscribed' ? 'Unsubscribe' : 'Resubscribe'}
                        </button>
                        <button
                          type="button"
                          disabled={busySubId === sub.id}
                          onClick={() => void handleDeleteSubscriber(sub)}
                          aria-label={`Delete ${sub.email}`}
                          className="border border-[#7A2E2A]/30 p-1.5 text-[#7A2E2A] hover:bg-[#7A2E2A] hover:text-[#F2F0EB] disabled:opacity-40"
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
        )
      ) : filtered.length === 0 ? (
        <div className="border border-[#111111]/12 py-14 text-center text-sm text-[#595651]">
          No customer profiles found.
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#111111]/12">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="px-4 py-3 text-right">Total Value</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {filtered.map((c) => (
                <tr key={c.uid}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#111111]">{c.fullName}</p>
                    <p className="text-[11px] text-[#595651]">{c.email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[#595651]">
                    {c.phone || '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular">{c.orderCount}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-medium">
                    {formatInr(c.totalSpentInr)}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[11px] text-[#595651]">
                    {c.createdAt || '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(c)}
                      className="inline-flex h-7 items-center gap-1 border border-[#111111]/20 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] hover:bg-[#111111] hover:text-[#F2F0EB]"
                    >
                      <Eye className="h-3 w-3" />
                      <span>View</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#080808]/65 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-lg flex-col bg-[#F2F0EB] text-[#111111]"
          >
            <div className="flex items-center justify-between border-b border-[#111111]/12 px-6 py-4">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                  Customer Record
                </p>
                <h2 className="font-display text-3xl font-bold uppercase leading-none">
                  {selected.fullName}
                </h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6 text-xs">
              <div className="grid grid-cols-2 gap-4 border border-[#111111]/12 p-4">
                <div>
                  <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">Email</p>
                  <p className="mt-1 break-all">{selected.email}</p>
                </div>
                <div>
                  <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">Phone</p>
                  <p className="mt-1 font-mono-tabular">{selected.phone || 'Not provided'}</p>
                </div>
                <div>
                  <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">Orders</p>
                  <p className="mt-1 font-mono-tabular text-lg font-bold">{selected.orderCount}</p>
                </div>
                <div>
                  <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">Recorded Spend</p>
                  <p className="mt-1 font-mono-tabular text-lg font-bold">
                    {formatInr(selected.totalSpentInr)}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-display text-2xl font-bold uppercase leading-none">
                  Order History
                </h3>
                {selected.customerOrders.length === 0 ? (
                  <p className="border border-[#111111]/12 py-8 text-center text-[#595651]">
                    No orders recorded for this customer.
                  </p>
                ) : (
                  <div className="divide-y divide-[#111111]/10 border border-[#111111]/12">
                    {selected.customerOrders.map((o) => (
                      <div key={o.orderRef} className="flex items-center justify-between p-3">
                        <div>
                          <p className="font-mono-tabular font-medium">{o.orderRef}</p>
                          <p className="text-[11px] text-[#595651]">
                            {o.createdAt} · {o.orderStatus}
                          </p>
                        </div>
                        <p className="font-mono-tabular font-semibold">{formatInr(o.totalInr)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <p className="text-[11px] leading-relaxed text-[#595651]">
                Saved delivery addresses and wishlist entries remain private inside the customer&apos;s own isolated subcollections unless attached directly to an order.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

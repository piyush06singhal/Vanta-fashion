import { FormEvent, useMemo, useState } from 'react';
import {
  SupportTicket,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../../types';
import {
  SUPPORT_CATEGORY_LABELS,
  deleteSupportTicketAdmin,
  updateSupportTicketAdmin,
} from '../../lib/supportStore';
import { auth } from '../../lib/firebase';

interface AdminSupportProps {
  tickets: SupportTicket[];
  onChanged: (msg: string) => Promise<void>;
}

const STATUS_TABS: { id: 'all' | SupportTicketStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'closed', label: 'Closed' },
];

export function AdminSupport({ tickets, onChanged }: AdminSupportProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | SupportTicketStatus>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(tickets[0]?.id ?? null);

  const selected = useMemo(
    () => tickets.find((t) => t.id === selectedId) ?? null,
    [tickets, selectedId]
  );

  const [draftStatus, setDraftStatus] = useState<SupportTicketStatus>('in-progress');
  const [draftPriority, setDraftPriority] = useState<SupportTicketPriority>('normal');
  const [draftReply, setDraftReply] = useState('');
  const [alsoEmailCustomer, setAlsoEmailCustomer] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectTicket = (ticket: SupportTicket) => {
    setSelectedId(ticket.id);
    setDraftStatus(ticket.status);
    setDraftPriority(ticket.priority);
    setDraftReply(ticket.adminReply ?? '');
    setConfirmDeleteId(null);
    setFeedback(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
      if (!q) return true;
      return (
        t.ticketRef.toLowerCase().includes(q) ||
        t.customerEmail.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        (t.orderRef ?? '').toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q)
      );
    });
  }, [tickets, filterStatus, search]);

  const openCount = tickets.filter(
    (t) => t.status === 'open' || t.status === 'in-progress'
  ).length;
  const urgentCount = tickets.filter(
    (t) => (t.status === 'open' || t.status === 'in-progress') && t.priority === 'urgent'
  ).length;

  const handleSaveTicket = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setFeedback(null);
    try {
      await updateSupportTicketAdmin({
        ticket: selected,
        status: draftStatus,
        priority: draftPriority,
        adminReply: draftReply,
      });

      let emailNote = '';
      if (alsoEmailCustomer && draftReply.trim().length > 0) {
        try {
          const idToken = await auth.currentUser?.getIdToken();
          if (idToken) {
            const resp = await fetch('/api/notifications/email', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                to: selected.customerEmail,
                subject: `VANTA Support Reply · ${selected.ticketRef}: ${selected.subject}`.slice(0, 140),
                message: [
                  `Hello ${selected.customerName},`,
                  '',
                  `Regarding your ticket ${selected.ticketRef}${selected.orderRef ? ` (Order ${selected.orderRef})` : ''}:`,
                  '',
                  draftReply.trim(),
                  '',
                  `Status: ${draftStatus.toUpperCase()}`,
                ].join('\n'),
              }),
            });
            const resBody = (await resp.json().catch(() => ({}))) as {
              delivered?: boolean;
              error?: string;
              message?: string;
            };
            if (resp.ok && resBody.delivered) {
              emailNote = ` Confirmation email sent to ${selected.customerEmail}.`;
            } else {
              emailNote = ` Saved in Firestore (email not delivered: ${resBody.error || resBody.message || 'provider rejected'}).`;
            }
          }
        } catch {
          emailNote = ' Saved in Firestore (email dispatch unreachable).';
        }
      }

      setFeedback(`Updated ticket ${selected.ticketRef}.${emailNote}`);
      await onChanged(`Updated ${selected.ticketRef} → ${draftStatus}`);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to update ticket right now.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (ticket: SupportTicket) => {
    setBusy(true);
    try {
      await deleteSupportTicketAdmin(ticket.id, ticket.ticketRef);
      if (selectedId === ticket.id) setSelectedId(null);
      setConfirmDeleteId(null);
      await onChanged(`Deleted ticket ${ticket.ticketRef}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-px border border-[#111111]/14 bg-[#111111]/14 sm:grid-cols-3">
        <div className="bg-[#F2F0EB] p-4">
          <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">
            Total Inquiries
          </p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">
            {tickets.length}
          </p>
        </div>
        <div className="bg-[#F2F0EB] p-4">
          <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">
            Open / In Progress
          </p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">
            {openCount}
          </p>
        </div>
        <div className="bg-[#F2F0EB] p-4">
          <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">
            Urgent Queue
          </p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">
            {urgentCount}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 border border-[#111111]/16 p-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] transition-colors ${
                filterStatus === tab.id
                  ? 'bg-[#111111] text-[#F2F0EB]'
                  : 'text-[#595651] hover:text-[#111111]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ticket ref, email, order ref…"
          className="h-9 w-full border border-[#111111]/20 bg-transparent px-3 sm:w-72"
        />
      </div>

      {feedback && (
        <div className="border border-[#111111]/20 bg-[#EAE6DE] px-4 py-3 text-[#111111]">
          {feedback}
        </div>
      )}

      {/* Split List + Detail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="border border-[#111111]/14 lg:col-span-5">
          <div className="border-b border-[#111111]/12 bg-[#EAE6DE] px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#595651]">
            Client Inquiries ({filtered.length})
          </div>
          {filtered.length === 0 ? (
            <p className="p-6 text-[#595651]">
              No support tickets match the active filter.
            </p>
          ) : (
            <div className="max-h-[600px] divide-y divide-[#111111]/12 overflow-y-auto">
              {filtered.map((t) => {
                const isSelected = selected?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTicket(t)}
                    className={`block w-full p-4 text-left transition-colors ${
                      isSelected ? 'bg-[#EAE6DE]' : 'hover:bg-[#EAE6DE]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-semibold text-[#111111]">
                        {t.ticketRef}
                      </span>
                      <span className="border border-[#111111]/25 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em]">
                        {t.status}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-medium text-[#111111]">{t.subject}</p>
                    <p className="mt-1 truncate text-[11px] text-[#595651]">
                      {t.customerName} · {t.customerEmail}
                    </p>
                    <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-[#595651]">
                      {SUPPORT_CATEGORY_LABELS[t.category]}
                      {t.orderRef ? ` · ${t.orderRef}` : ''} · {t.priority}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="border border-[#111111]/14 p-6 lg:col-span-7">
          {!selected ? (
            <p className="text-[#595651]">
              Select a support ticket on the left to inspect details, respond, and update resolution status.
            </p>
          ) : (
            <form onSubmit={(e) => void handleSaveTicket(e)} className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#111111]/12 pb-4">
                <div>
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                    {selected.ticketRef} · {SUPPORT_CATEGORY_LABELS[selected.category]}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold uppercase text-[#111111]">
                    {selected.subject}
                  </h3>
                  <p className="mt-1 text-[#3B3935]">
                    {selected.customerName} ·{' '}
                    <a
                      href={`mailto:${selected.customerEmail}`}
                      className="underline underline-offset-2"
                    >
                      {selected.customerEmail}
                    </a>
                    {selected.customerPhone ? ` · ${selected.customerPhone}` : ''}
                  </p>
                  <p className="mt-1 text-[11px] text-[#595651]">
                    Created {selected.createdAt}
                    {selected.orderRef ? ` · Order ${selected.orderRef}` : ''}
                    {selected.pageUrl ? ` · Source ${selected.pageUrl}` : ''}
                    {selected.userId === 'guest' ? ' · Guest Submission' : ' · Verified Account'}
                  </p>
                </div>

                {confirmDeleteId === selected.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(selected)}
                      className="bg-[#7A2E2A] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F2F0EB]"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="border border-[#111111]/25 px-3 py-1.5 text-[10px] uppercase tracking-[0.14em]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selected.id)}
                    className="border border-[#7A2E2A]/40 px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#7A2E2A] hover:bg-[#7A2E2A] hover:text-[#F2F0EB]"
                  >
                    Delete
                  </button>
                )}
              </div>

              <div className="border border-[#111111]/14 bg-[#EAE6DE] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#595651]">
                  Customer Message
                </p>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#111111]">
                  {selected.message}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Ticket Status
                  </label>
                  <select
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as SupportTicketStatus)}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2.5"
                  >
                    <option value="open">Open</option>
                    <option value="in-progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Priority
                  </label>
                  <select
                    value={draftPriority}
                    onChange={(e) => setDraftPriority(e.target.value as SupportTicketPriority)}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2.5"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Concierge Reply (Visible to Signed-In Client &amp; Optional Email)
                </label>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={draftReply}
                  onChange={(e) => setDraftReply(e.target.value)}
                  placeholder="Write your resolution steps, replacement tracking, or explanation for the customer…"
                  className="mt-1.5 w-full border border-[#111111]/20 bg-transparent p-3 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#3B3935]">
                <input
                  type="checkbox"
                  checked={alsoEmailCustomer}
                  onChange={(e) => setAlsoEmailCustomer(e.target.checked)}
                />
                <span>Send response to customer via email (Resend)</span>
              </label>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 bg-[#111111] px-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] disabled:opacity-55"
                >
                  {busy ? 'Saving…' : 'Save Update & Reply'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

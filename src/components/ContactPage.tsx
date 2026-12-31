import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  PreviewOrder,
  StoreSettings,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
  UserProfile,
} from '../types';
import {
  SUPPORT_CATEGORY_LABELS,
  closeMySupportTicket,
  fetchMySupportTickets,
  submitSupportTicket,
} from '../lib/supportStore';

interface ContactPageProps {
  settings: StoreSettings;
  userId?: string;
  isVerified: boolean;
  profile: UserProfile | null;
  orders: PreviewOrder[];
  initialOrderRef?: string;
  onReturnHome: () => void;
  onOpenOrders: () => void;
  onOpenStylist: () => void;
  onOpenRefundPolicy: () => void;
  onOpenAuth: () => void;
}

const TOPIC_OPTIONS: { id: SupportTicketCategory; label: string; hint: string }[] = [
  {
    id: 'order-issue',
    label: 'Order & Delivery',
    hint: 'Missing parcel, dispatch delay, address correction, or courier update',
  },
  {
    id: 'payment-billing',
    label: 'Payment & Billing',
    hint: 'Razorpay debit check, failed checkout, or refund status',
  },
  {
    id: 'sizing-exchange',
    label: 'Size & Exchange',
    hint: 'Garment measurements, size swap, or return pickup request',
  },
  {
    id: 'damaged-item',
    label: 'Damaged / Incorrect Item',
    hint: 'Stitch defect, wrong size received, or transit damage',
  },
  {
    id: 'website-bug',
    label: 'Website Issue',
    hint: 'Checkout error, sign-in glitch, broken link, or try-on problem',
  },
  {
    id: 'general',
    label: 'General Inquiry',
    hint: 'Studio appointments, garment care, or restock requests',
  },
];

const TICKET_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  open: 'Open · In Review',
  'in-progress': 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export function ContactPage({
  settings,
  userId,
  isVerified,
  profile,
  orders,
  initialOrderRef,
  onReturnHome,
  onOpenOrders,
  onOpenStylist,
  onOpenRefundPolicy,
  onOpenAuth,
}: ContactPageProps) {
  const supportEmail = settings.supportEmail || 'piyush.singhal.2004@gmail.com';
  const headquarters = settings.headquarters || 'Jaipur, Rajasthan';

  const [category, setCategory] = useState<SupportTicketCategory>(
    initialOrderRef ? 'order-issue' : 'order-issue'
  );
  const [customerName, setCustomerName] = useState(profile?.fullName ?? '');
  const [customerEmail, setCustomerEmail] = useState(profile?.email ?? '');
  const [customerPhone, setCustomerPhone] = useState(profile?.phone ?? '');
  const [orderRef, setOrderRef] = useState(initialOrderRef ?? '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    ticket: SupportTicket;
    adminAlertDelivered: boolean;
    customerReceiptDelivered: boolean;
  } | null>(null);

  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (profile?.fullName && !customerName) setCustomerName(profile.fullName);
    if (profile?.email && !customerEmail) setCustomerEmail(profile.email);
    if (profile?.phone && !customerPhone) setCustomerPhone(profile.phone);
  }, [profile, customerName, customerEmail, customerPhone]);

  useEffect(() => {
    if (initialOrderRef) {
      setOrderRef(initialOrderRef);
      setCategory('order-issue');
    }
  }, [initialOrderRef]);

  useEffect(() => {
    if (!userId || !isVerified) {
      setMyTickets([]);
      return;
    }
    let cancelled = false;
    setTicketsLoading(true);
    void fetchMySupportTickets(userId)
      .then((list) => {
        if (!cancelled) setMyTickets(list);
      })
      .catch(() => {
        if (!cancelled) setMyTickets([]);
      })
      .finally(() => {
        if (!cancelled) setTicketsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, isVerified]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(supportEmail);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmittedResult(null);
    setSubmitting(true);
    try {
      const currentPage =
        typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : '/contact';
      const result = await submitSupportTicket({
        customerName,
        customerEmail,
        customerPhone: customerPhone || undefined,
        orderRef: orderRef || undefined,
        pageUrl: currentPage,
        category,
        subject,
        message,
      });
      setSubmittedResult(result);
      setSubject('');
      setMessage('');
      if (userId && isVerified) {
        setMyTickets((prev) => [result.ticket, ...prev]);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit your request right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseTicket = async (ticketId: string) => {
    setClosingId(ticketId);
    try {
      await closeMySupportTicket(ticketId);
      setMyTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status: 'closed' } : t))
      );
    } catch {
      // keep silent; status remains unchanged
    } finally {
      setClosingId(null);
    }
  };

  const activeTopic = TOPIC_OPTIONS.find((t) => t.id === category) ?? TOPIC_OPTIONS[0];

  return (
    <div className="min-h-screen bg-[#F2F0EB] pt-24 pb-24 text-[#111111] md:pt-28">
      <div className="mx-auto w-full max-w-[1440px] px-5 md:px-10 lg:px-12">
        {/* Back Breadcrumb */}
        <div className="border-b border-[#111111]/12 pb-6">
          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#595651] transition-colors hover:text-[#111111]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Storefront</span>
          </button>
        </div>

        {/* Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="border-b border-[#111111]/14 py-10 md:py-12"
        >
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.24em] text-[#595651]">
            Client Concierge &amp; Issue Resolution
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold uppercase leading-[0.96] tracking-[0.02em] text-[#111111] md:text-6xl">
            How Can We Help
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#3B3935] md:text-base">
            Facing an issue with an order, payment, garment fit, or the website? Send your concern below—every ticket is stored in our operations queue and reviewed directly by our studio team.
          </p>
        </motion.div>

        {/* Self-Service Guidance Strip */}
        <div className="grid grid-cols-1 gap-px border-b border-[#111111]/14 bg-[#111111]/14 md:grid-cols-3">
          <div className="bg-[#F2F0EB] p-6">
            <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#595651]">
              <Package className="h-3.5 w-3.5 text-[#111111]" />
              <span>Track or Cancel Orders</span>
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#3B3935]">
              View live courier scans, copy dispatch IDs, or cancel orders in placed status immediately.
            </p>
            <button
              type="button"
              onClick={onOpenOrders}
              className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] underline underline-offset-4"
            >
              <span>Open My Orders</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>

          <div className="bg-[#F2F0EB] p-6">
            <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#595651]">
              <Clock className="h-3.5 w-3.5 text-[#111111]" />
              <span>Returns &amp; Exchanges</span>
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#3B3935]">
              Unworn pieces are eligible for size exchange or return pickup within{' '}
              {settings.returnWindowDays ?? 14} days of delivery.
            </p>
            <button
              type="button"
              onClick={onOpenRefundPolicy}
              className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] underline underline-offset-4"
            >
              <span>Read Cancellation &amp; Returns</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>

          <div className="bg-[#F2F0EB] p-6">
            <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#595651]">
              <MessageSquare className="h-3.5 w-3.5 text-[#111111]" />
              <span>Fit &amp; Silhouette Advice</span>
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#3B3935]">
              Need garment sizing measurements or outfit pairing before ordering? Ask our styling concierge.
            </p>
            <button
              type="button"
              onClick={onOpenStylist}
              className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] underline underline-offset-4"
            >
              <span>Open Personal Stylist</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Main 12-Column Grid */}
        <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left: Structured Issue Submission Form */}
          <section className="lg:col-span-7">
            <h2 className="font-display text-2xl font-bold uppercase tracking-[0.02em] text-[#111111]">
              Submit a Request or Report an Issue
            </h2>
            <p className="mt-1.5 text-xs text-[#595651]">
              Typical concierge response time: within 24 hours ({settings.businessHours || 'Mon–Sat, 10:00–19:00 IST'}).
            </p>

            {submittedResult && (
              <div
                role="status"
                className="mt-6 space-y-3 border border-[#111111] bg-[#EAE6DE] p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono-tabular text-xs font-semibold uppercase tracking-[0.16em] text-[#111111]">
                    Ticket Logged · {submittedResult.ticket.ticketRef}
                  </p>
                  <span className="border border-[#111111]/25 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#111111]">
                    Open
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[#3B3935]">
                  Thank you, {submittedResult.ticket.customerName}. Your request{' '}
                  <span className="font-mono-tabular font-semibold text-[#111111]">
                    {submittedResult.ticket.ticketRef}
                  </span>{' '}
                  has been saved for our support team to review and reach back out to{' '}
                  <span className="font-medium text-[#111111]">
                    {submittedResult.ticket.customerEmail}
                  </span>
                  .
                </p>
                <p className="text-xs text-[#595651]">
                  {submittedResult.adminAlertDelivered
                    ? 'Our studio support inbox was notified immediately.'
                    : 'Your ticket is queued inside our support console.'}
                  {submittedResult.customerReceiptDelivered
                    ? ' A confirmation email was sent to your address.'
                    : ''}
                </p>
              </div>
            )}

            {submitError && (
              <div
                role="alert"
                className="mt-6 border border-[#7A2E2A]/45 bg-[#F8EAE8] px-5 py-3.5 text-xs font-medium text-[#6A2E2A]"
              >
                {submitError}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-8 space-y-7">
              {/* Interactive Topic Buttons */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#595651]">
                  1. What Do You Need Help With?
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {TOPIC_OPTIONS.map((opt) => {
                    const active = category === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCategory(opt.id)}
                        className={`border px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.12em] transition-colors whitespace-nowrap truncate ${
                          active
                            ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                            : 'border-[#111111]/20 bg-transparent text-[#3B3935] hover:border-[#111111] hover:text-[#111111]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-[#595651]">{activeTopic.hint}</p>
              </div>

              {/* Customer Details */}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651]">
                    Full Name *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={100}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your name"
                    className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] outline-none transition-colors focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651]">
                    Reply Email Address *
                  </label>
                  <input
                    required
                    type="email"
                    maxLength={160}
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] outline-none transition-colors focus:border-[#111111]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651]">
                    Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    maxLength={24}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] outline-none transition-colors focus:border-[#111111]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651]">
                    Order Reference (If Applicable)
                  </label>
                  {orders.length > 0 ? (
                    <div className="mt-2 space-y-2">
                      <select
                        value={
                          orders.some((o) => o.orderRef === orderRef) ? orderRef : '__custom__'
                        }
                        onChange={(e) => {
                          const v = e.target.value;
                          setOrderRef(v === '__custom__' ? '' : v);
                        }}
                        className="w-full border-b border-[#111111]/30 bg-[#F2F0EB] py-2.5 text-sm text-[#111111] outline-none focus:border-[#111111]"
                      >
                        <option value="">No specific order / general issue</option>
                        {orders.map((o) => (
                          <option key={o.orderRef} value={o.orderRef}>
                            {o.orderRef} · {o.createdAt} (₹{o.totalInr.toLocaleString('en-IN')})
                          </option>
                        ))}
                        <option value="__custom__">Enter another order reference…</option>
                      </select>
                      {!orders.some((o) => o.orderRef === orderRef) && (
                        <input
                          type="text"
                          maxLength={64}
                          value={orderRef}
                          onChange={(e) => setOrderRef(e.target.value)}
                          placeholder="e.g., VNT-2026-0142"
                          className="w-full border-b border-[#111111]/25 bg-transparent py-2 font-mono-tabular text-xs text-[#111111] outline-none focus:border-[#111111]"
                        />
                      )}
                    </div>
                  ) : (
                    <input
                      type="text"
                      maxLength={64}
                      value={orderRef}
                      onChange={(e) => setOrderRef(e.target.value)}
                      placeholder="e.g., VNT-2026-0142"
                      className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 font-mono-tabular text-sm text-[#111111] outline-none transition-colors focus:border-[#111111]"
                    />
                  )}
                </div>
              </div>

              {/* Subject */}
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651]">
                  Subject *
                </label>
                <input
                  required
                  type="text"
                  minLength={3}
                  maxLength={140}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary (e.g., Need size swap on Merino Knit or Checkout page error)"
                  className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] outline-none transition-colors focus:border-[#111111]"
                />
              </div>

              {/* Message */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#595651]">
                    Describe Your Concern *
                  </label>
                  <span className="font-mono-tabular text-[10px] text-[#595651]">
                    {message.length} / 2000
                  </span>
                </div>
                <textarea
                  required
                  rows={5}
                  minLength={10}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Include helpful context such as garment name, size, payment reference, or what happened on the page..."
                  className="mt-2 w-full border border-[#111111]/25 bg-[#F9F8F5] p-4 text-sm leading-relaxed text-[#111111] outline-none transition-colors focus:border-[#111111]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-12 items-center justify-center bg-[#111111] px-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A] disabled:opacity-55"
              >
                {submitting ? 'Submitting Request…' : 'Send to Client Care'}
              </button>
            </form>
          </section>

          {/* Right: Direct Studio Contact & User's Past Tickets */}
          <aside className="space-y-8 lg:col-span-5">
            {/* Direct Concierge Contact */}
            <div className="border border-[#111111]/16 bg-[#EAE6DE] p-7">
              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#595651]">
                Direct Concierge Desk
              </p>
              <h3 className="mt-2 font-display text-2xl font-bold uppercase text-[#111111]">
                {settings.legalEntityName || 'VANTA Studio'}
              </h3>

              <dl className="mt-5 space-y-4 text-sm text-[#3B3935]">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                      Support Email
                    </dt>
                    <dd className="mt-1 flex flex-wrap items-center gap-3">
                      <a
                        href={`mailto:${supportEmail}`}
                        className="break-all font-medium text-[#111111] underline underline-offset-4"
                      >
                        {supportEmail}
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyEmail()}
                        className="inline-flex items-center gap-1 border border-[#111111]/25 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB]"
                      >
                        {copiedEmail ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </dd>
                  </div>
                </div>

                {settings.supportPhone && (
                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                    <div>
                      <dt className="text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                        Client Care Line
                      </dt>
                      <dd className="font-mono-tabular mt-1 font-medium text-[#111111]">
                        {settings.supportPhone}
                      </dd>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                      Atelier &amp; Dispatch Headquarters
                    </dt>
                    <dd className="mt-1 text-[#111111]">{headquarters}</dd>
                    <dd className="mt-0.5 text-xs text-[#595651]">
                      {settings.businessHours || 'Monday – Saturday, 10:00 – 19:00 IST'}
                    </dd>
                  </div>
                </div>

                {(settings.grievanceOfficerName || settings.grievanceOfficerEmail) && (
                  <div className="border-t border-[#111111]/12 pt-4 text-xs text-[#595651]">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                      Grievance Redressal Officer
                    </p>
                    <p className="mt-1 text-[#111111]">
                      {[settings.grievanceOfficerName, settings.grievanceOfficerEmail]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                )}
              </dl>
            </div>

            {/* Signed-In Client's Ticket History */}
            <div className="border border-[#111111]/16 p-7">
              <div className="flex items-center justify-between border-b border-[#111111]/12 pb-3">
                <h3 className="font-display text-xl font-bold uppercase text-[#111111]">
                  Your Support Requests
                </h3>
                {isVerified && userId && (
                  <span className="font-mono-tabular text-[11px] text-[#595651]">
                    {myTickets.length} total
                  </span>
                )}
              </div>

              {!userId || !isVerified ? (
                <div className="mt-5 space-y-4 text-xs text-[#595651]">
                  <p className="leading-relaxed">
                    You can submit requests as a guest anytime. Sign in with your verified account to view saved ticket history and read concierge replies right here.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="border border-[#111111] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                  >
                    Sign In to Track Tickets
                  </button>
                </div>
              ) : ticketsLoading ? (
                <p className="mt-5 text-xs text-[#595651]">Loading your inquiries…</p>
              ) : myTickets.length === 0 ? (
                <p className="mt-5 text-xs leading-relaxed text-[#595651]">
                  You have not logged any support requests yet. Any order or website concern you submit on the left will appear here with live resolution status.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[#111111]/12">
                  {myTickets.slice(0, 10).map((tkt) => (
                    <div key={tkt.id} className="space-y-2.5 py-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold text-[#111111]">
                          {tkt.ticketRef}
                        </span>
                        <span
                          className={`border px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] ${
                            tkt.status === 'resolved'
                              ? 'border-[#1F5A34]/40 text-[#1F5A34]'
                              : tkt.status === 'closed'
                                ? 'border-[#111111]/20 text-[#595651]'
                                : 'border-[#111111]/35 text-[#111111]'
                          }`}
                        >
                          {TICKET_STATUS_LABELS[tkt.status]}
                        </span>
                      </div>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#595651]">
                        {SUPPORT_CATEGORY_LABELS[tkt.category]}
                        {tkt.orderRef ? ` · Order ${tkt.orderRef}` : ''}
                        {tkt.createdAt ? ` · ${tkt.createdAt}` : ''}
                      </p>
                      <p className="font-semibold text-[#111111]">{tkt.subject}</p>
                      <p className="leading-relaxed text-[#3B3935]">{tkt.message}</p>

                      {tkt.adminReply && (
                        <div className="border border-[#111111]/16 bg-[#EAE6DE] p-3.5">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111]">
                            Concierge Response
                          </p>
                          <p className="mt-1 whitespace-pre-line leading-relaxed text-[#111111]">
                            {tkt.adminReply}
                          </p>
                        </div>
                      )}

                      {tkt.status !== 'closed' && (
                        <div className="pt-1">
                          <button
                            type="button"
                            disabled={closingId === tkt.id}
                            onClick={() => void handleCloseTicket(tkt.id)}
                            className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#595651] underline underline-offset-4 hover:text-[#111111] disabled:opacity-50"
                          >
                            {closingId === tkt.id ? 'Closing…' : 'Mark Issue Resolved / Close'}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

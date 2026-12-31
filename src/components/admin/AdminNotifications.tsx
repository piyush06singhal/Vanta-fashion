import { FormEvent, useEffect, useState } from 'react';
import { UserProfile } from '../../types';
import { createNotificationRecord } from '../../lib/growthStore';
import { auth } from '../../lib/firebase';

interface AdminNotificationsProps {
  customers: UserProfile[];
  onChanged: (msg: string) => Promise<void>;
}

interface GrowthStatus {
  aiConfigured: boolean;
  emailConfigured: boolean;
  emailProvider: string;
  paymentGatewayConfigured: boolean;
  schedulerConfigured: boolean;
  cartRecoverySecretPersistent: boolean;
}

export function AdminNotifications({ customers, onChanged }: AdminNotificationsProps) {
  const [status, setStatus] = useState<GrowthStatus | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState<'consented' | 'single'>('consented');
  const [singleUid, setSingleUid] = useState('');
  const [sendEmailToo, setSendEmailToo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/growth/status')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Status unavailable'))))
      .then((d: GrowthStatus) => setStatus(d))
      .catch(() => setStatus(null));
  }, []);

  const consentedCustomers = customers.filter((c) => Boolean(c.marketingConsent));

  const handleBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const recipients =
        target === 'single'
          ? customers.filter((c) => c.uid === singleUid)
          : consentedCustomers;
      if (recipients.length === 0) {
        setFeedback('No eligible recipients found (respecting marketing consent).');
        return;
      }

      let emailStatusNote = '';
      let emailDeliveryStatus: 'not-applicable' | 'not-configured' | 'sent' | 'failed' = 'not-applicable';

      if (sendEmailToo) {
        if (!status?.emailConfigured) {
          emailDeliveryStatus = 'not-configured';
          emailStatusNote = ' Email NOT sent (RESEND_API_KEY not configured on server).';
        } else {
          let sent = 0;
          let failed = 0;
          const idToken = await auth.currentUser?.getIdToken();
          if (!idToken) {
            setFeedback('Administrator sign-in expired. Please sign in again before sending email.');
            return;
          }
          let lastError = '';
          for (const rec of recipients) {
            const resp = await fetch('/api/notifications/email', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({ to: rec.email, subject: title, message }),
            });
            const d = (await resp.json().catch(() => ({}))) as {
              delivered?: boolean;
              error?: string;
              message?: string;
            };
            if (resp.ok && d.delivered) sent += 1;
            else {
              failed += 1;
              if (d.error || d.message) lastError = d.error || d.message || '';
            }
          }
          emailDeliveryStatus = sent > 0 && failed === 0 ? 'sent' : 'failed';
          emailStatusNote = ` Email: ${sent} sent, ${failed} failed.${lastError ? ` (${lastError})` : ''}`;
        }
      }

      for (const rec of recipients) {
        await createNotificationRecord({
          userId: rec.uid,
          category: 'promotion',
          title,
          message,
          channel: sendEmailToo ? 'email' : 'in-app',
          emailDeliveryStatus,
        });
      }

      setTitle('');
      setMessage('');
      setFeedback(`Delivered ${recipients.length} in-app notification(s).${emailStatusNote}`);
      await onChanged(`Sent ${recipients.length} notification(s).`);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to send notifications right now. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Real Integration Readiness */}
      <div className="grid grid-cols-1 gap-px border border-[#111111]/12 bg-[#111111]/12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-[#F2F0EB] p-4">
          <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">Email Provider</p>
          <p className="mt-2 font-display text-2xl font-bold uppercase">
            {status?.emailConfigured ? `Ready (${status.emailProvider})` : 'Not Configured'}
          </p>
        </div>
        <div className="bg-[#F2F0EB] p-4">
          <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">Payment Gateway</p>
          <p className="mt-2 font-display text-2xl font-bold uppercase">
            {status?.paymentGatewayConfigured ? 'Ready (Razorpay)' : 'Not Configured'}
          </p>
        </div>
        <div className="bg-[#F2F0EB] p-4">
          <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">Cron Scheduler</p>
          <p className="mt-2 font-display text-2xl font-bold uppercase">
            {status?.schedulerConfigured ? 'Active' : 'Not Configured'}
          </p>
        </div>
        <div className="bg-[#F2F0EB] p-4">
          <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">Marketing Opt-Ins</p>
          <p className="mt-2 font-display text-2xl font-bold uppercase tabular-nums">
            {consentedCustomers.length} / {customers.length}
          </p>
        </div>
      </div>

      {feedback && (
        <div className="border border-[#111111]/20 bg-[#EAE6DE] px-4 py-3 text-[#111111]">
          {feedback}
        </div>
      )}

      <form onSubmit={(e) => void handleBroadcast(e)} className="max-w-2xl space-y-4 border border-[#111111]/14 p-6">
        <h2 className="border-b border-[#111111]/12 pb-2 font-display text-2xl font-bold uppercase leading-none">
          Send Customer Notification
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value as 'consented' | 'single')}
            className="h-9 border border-[#111111]/20 bg-[#F2F0EB] px-2.5"
          >
            <option value="consented">Opted-in Customers ({consentedCustomers.length})</option>
            <option value="single">Single Customer</option>
          </select>
          {target === 'single' && (
            <select
              value={singleUid}
              onChange={(e) => setSingleUid(e.target.value)}
              className="h-9 border border-[#111111]/20 bg-[#F2F0EB] px-2.5"
            >
              <option value="">Select customer…</option>
              {customers.map((c) => (
                <option key={c.uid} value={c.uid}>{c.email}</option>
              ))}
            </select>
          )}
        </div>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Headline (e.g., Archive 04 Restock Live)"
          className="h-9 w-full border border-[#111111]/20 bg-transparent px-3"
        />
        <textarea
          required
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Notification message…"
          className="w-full border border-[#111111]/20 bg-transparent p-3"
        />
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={sendEmailToo}
            onChange={(e) => setSendEmailToo(e.target.checked)}
          />
          <span>
            Also attempt email delivery ({status?.emailConfigured ? 'Resend ready' : 'will record not-configured honestly'})
          </span>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="block h-10 bg-[#111111] px-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]"
        >
          {busy ? 'Sending…' : 'Send Notification'}
        </button>
      </form>
    </div>
  );
}

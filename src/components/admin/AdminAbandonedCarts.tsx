import { FormEvent, useState } from 'react';
import { Copy } from 'lucide-react';
import { formatInr } from '../../data/catalog';
import { AbandonedCartRecord, CartRecoveryCampaign } from '../../types';
import { saveCartRecoveryCampaignAdmin } from '../../lib/growthStore';
import { auth } from '../../lib/firebase';

interface AdminAbandonedCartsProps {
  carts: AbandonedCartRecord[];
  campaigns: CartRecoveryCampaign[];
  onChanged: (msg: string) => Promise<void>;
}

export function AdminAbandonedCarts({ carts, campaigns, onChanged }: AdminAbandonedCartsProps) {
  const [name, setName] = useState('24h Recovery Reminder');
  const [hours, setHours] = useState(24);
  const [promoCode, setPromoCode] = useState('');
  const [linkMsg, setLinkMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Exclude converted orders from active abandonment queue
  const unconverted = carts.filter((c) => !c.converted && c.itemsCount > 0);
  const convertedCount = carts.filter((c) => c.converted).length;

  const handleSaveCampaign = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveCartRecoveryCampaignAdmin({
        id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'default-recovery',
        name,
        inactiveAfterHours: hours,
        reminderLimit: 1,
        promoCode: promoCode.trim().toUpperCase() || undefined,
        active: true,
      });
      setPromoCode('');
      await onChanged('Saved cart recovery campaign configuration.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateRecoveryLink = async (cart: AbandonedCartRecord) => {
    setLinkMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setLinkMsg('Administrator sign-in required to mint recovery links.');
        return;
      }
      const resp = await fetch('/api/cart/recover-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ items: cart.items }),
      });
      const data = (await resp.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!resp.ok || !data.token) {
        setLinkMsg(data.error || 'Could not generate recovery token.');
        return;
      }
      const url = `${window.location.origin}${window.location.pathname}#bag?recover=${encodeURIComponent(data.token)}`;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url);
          setLinkMsg(`Signed recovery link copied for ${cart.customerEmail || cart.id} (expires in 7 days).`);
        } else {
          setLinkMsg(`Signed recovery link ready (copy manually): ${url}`);
        }
      } catch {
        setLinkMsg(`Signed recovery link ready (clipboard blocked, copy manually): ${url}`);
      }
    } catch {
      setLinkMsg('Failed to generate recovery link.');
    }
  };

  const handleRunRecoveryScheduler = async (dryRun: boolean) => {
    setBusy(true);
    setLinkMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setLinkMsg('Administrator sign-in required to run the recovery scheduler.');
        return;
      }
      const resp = await fetch('/api/scheduler/abandoned-carts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          dryRun,
          inactiveAfterHours: hours,
          carts: unconverted.map((c) => ({
            id: c.id,
            email: c.customerEmail || '',
            customerName: c.customerName || '',
            items: c.items,
            subtotalInr: c.subtotalInr,
            marketingConsent: c.marketingConsent,
            converted: c.converted,
            lastActiveMs: c.lastActiveMs || 0,
            promoCode: promoCode.trim().toUpperCase() || undefined,
          })),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        evaluated?: number;
        eligible?: number;
        sent?: number;
        skipped?: number;
        failed?: number;
        emailConfigured?: boolean;
      };
      if (!resp.ok) {
        setLinkMsg(data.error || 'Scheduler run failed.');
        return;
      }
      const modeLabel = dryRun ? 'Dry-run complete' : 'Recovery batch complete';
      setLinkMsg(
        `${modeLabel}: ${data.evaluated ?? 0} evaluated · ${data.eligible ?? 0} eligible · ${data.sent ?? 0} sent · ${data.skipped ?? 0} skipped · ${data.failed ?? 0} failed${
          !data.emailConfigured ? ' (RESEND_API_KEY not configured yet).' : '.'
        }`
      );
    } catch {
      setLinkMsg('Unable to reach scheduler endpoint.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-col gap-3 border border-[#111111]/18 bg-[#EAE6DE] p-4 leading-relaxed text-[#3B3935] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <strong>Scheduler & Email Automation:</strong> Endpoint <code>POST /api/scheduler/abandoned-carts</code> is live and protected by <code>CRON_SECRET</code> or verified admin login. Converted orders are automatically excluded ({convertedCount} converted). Set <code>RESEND_API_KEY</code>, <code>RESEND_FROM_EMAIL</code>, and <code>CRON_SECRET</code> in server secrets for automated daily dispatch.
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || unconverted.length === 0}
            onClick={() => void handleRunRecoveryScheduler(true)}
            className="h-8 border border-[#111111]/30 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-45"
          >
            Dry-Run Batch
          </button>
          <button
            type="button"
            disabled={busy || unconverted.length === 0}
            onClick={() => void handleRunRecoveryScheduler(false)}
            className="h-8 bg-[#111111] px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F2F0EB] disabled:opacity-45"
          >
            Send Recovery Emails
          </button>
        </div>
      </div>

      {linkMsg && (
        <div className="border border-[#111111]/20 bg-[#F2F0EB] px-4 py-3 text-[#111111]">
          {linkMsg}
        </div>
      )}

      <form onSubmit={(e) => void handleSaveCampaign(e)} className="grid grid-cols-1 gap-3 border border-[#111111]/14 p-5 sm:grid-cols-5">
        <h2 className="sm:col-span-5 border-b border-[#111111]/10 pb-2 font-display text-2xl font-bold uppercase leading-none">
          Recovery Campaign Rules ({campaigns.length})
        </h2>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Campaign name"
          className="h-9 border border-[#111111]/20 bg-transparent px-2.5 sm:col-span-2"
        />
        <input
          type="number"
          min={1}
          value={hours}
          onChange={(e) => setHours(Number(e.target.value))}
          placeholder="Hours inactive"
          className="h-9 border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
        />
        <input
          value={promoCode}
          onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
          placeholder="Optional promo code"
          className="h-9 border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular uppercase"
        />
        <button
          type="submit"
          disabled={busy}
          className="h-9 bg-[#111111] px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB]"
        >
          Save Rule
        </button>
      </form>

      <div className="overflow-x-auto border border-[#111111]/12">
        <table className="w-full text-left">
          <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3 text-right">Items</th>
              <th className="px-4 py-3 text-right">Value</th>
              <th className="px-4 py-3">Consent</th>
              <th className="px-4 py-3">Email Status</th>
              <th className="px-4 py-3">Last Active</th>
              <th className="px-4 py-3 text-right">Recovery</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#111111]/8">
            {unconverted.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#595651]">
                  No inactive unconverted customer carts recorded.
                </td>
              </tr>
            ) : (
              unconverted.map((cart) => (
                <tr key={cart.id}>
                  <td className="px-4 py-3">{cart.customerEmail || cart.customerName || cart.id}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">{cart.itemsCount}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-semibold">{formatInr(cart.subtotalInr)}</td>
                  <td className="px-4 py-3 font-mono-tabular uppercase">
                    {cart.marketingConsent ? 'Opted In' : 'No Consent'}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[10px] uppercase">
                    {cart.recoveryEmailStatus}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[#595651]">{cart.lastActiveAt}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleGenerateRecoveryLink(cart)}
                      className="inline-flex h-7 items-center gap-1 border border-[#111111]/25 px-2.5 text-[10px] uppercase hover:bg-[#111111] hover:text-[#F2F0EB]"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Copy Link</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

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

  return (
    <div className="space-y-6 text-xs">
      <div className="border border-[#111111]/18 bg-[#EAE6DE] p-4 leading-relaxed text-[#3B3935]">
        <strong>Backend Scheduling & Email Limitation:</strong> No external cron scheduler (e.g., Cloud Scheduler) or email provider (<code>RESEND_API_KEY</code>) is configured yet. Carts are tracked when authenticated customers modify their bag, converted orders are automatically excluded ({convertedCount} converted), and signed HMAC recovery links can be copied manually below.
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

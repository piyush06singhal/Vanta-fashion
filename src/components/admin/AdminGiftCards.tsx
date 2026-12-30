import { FormEvent, useState } from 'react';
import { formatInr } from '../../data/catalog';
import { GiftCardRecord, GiftCardTransaction } from '../../types';
import { adjustGiftCardAdmin, issueGiftCardAdmin } from '../../lib/growthStore';

interface AdminGiftCardsProps {
  cards: GiftCardRecord[];
  transactions: GiftCardTransaction[];
  onChanged: (msg: string) => Promise<void>;
}

export function AdminGiftCards({ cards, transactions, onChanged }: AdminGiftCardsProps) {
  const [balance, setBalance] = useState(2500);
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleIssue = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await issueGiftCardAdmin({
        code: code || undefined,
        initialBalanceInr: balance,
        recipientEmail: email || undefined,
        expiresAt: expiresAt || undefined,
        note: note || undefined,
      });
      setCode('');
      setEmail('');
      setNote('');
      await onChanged(`Issued gift card ${created.code} (${formatInr(created.initialBalanceInr)}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue gift card.');
    } finally {
      setBusy(false);
    }
  };

  const handleVoid = async (card: GiftCardRecord) => {
    setBusy(true);
    try {
      await adjustGiftCardAdmin({
        code: card.code,
        deltaInr: 0,
        voidCard: true,
        note: 'Voided from Admin Console',
      });
      await onChanged(`Voided gift card ${card.code}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="border border-[#111111]/18 bg-[#EAE6DE] p-4 leading-relaxed text-[#3B3935]">
        <strong>External Blocker — No Payment Gateway Connected:</strong> Paid customer gift card purchases and atomic payment-time checkout deductions require a live payment gateway (e.g., Razorpay/Stripe) plus server-side Admin SDK / Cloud Functions. Admins can issue and manage complimentary/store-credit gift cards here with transactional negative-balance protection.
      </div>

      <form onSubmit={(e) => void handleIssue(e)} className="grid grid-cols-1 gap-3 border border-[#111111]/14 p-5 sm:grid-cols-5">
        <div className="sm:col-span-5 flex items-center justify-between border-b border-[#111111]/10 pb-2">
          <h2 className="font-display text-2xl font-bold uppercase leading-none">
            Issue Gift Card
          </h2>
          {error && <span className="text-[#7A2E2A]">{error}</span>}
        </div>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Code (auto if blank)"
          className="h-9 border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular uppercase"
        />
        <input
          required
          type="number"
          min={1}
          value={balance}
          onChange={(e) => setBalance(Number(e.target.value))}
          placeholder="Balance ₹"
          className="h-9 border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Recipient email"
          className="h-9 border border-[#111111]/20 bg-transparent px-2.5"
        />
        <input
          type="date"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          className="h-9 border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
        />
        <button
          type="submit"
          disabled={busy}
          className="h-9 bg-[#111111] px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB]"
        >
          Issue Card
        </button>
      </form>

      <div className="overflow-x-auto border border-[#111111]/12">
        <table className="w-full text-left">
          <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Recipient</th>
              <th className="px-4 py-3 text-right">Initial</th>
              <th className="px-4 py-3 text-right">Balance</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#111111]/8">
            {cards.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#595651]">
                  No gift cards issued yet.
                </td>
              </tr>
            ) : (
              cards.map((c) => (
                <tr key={c.code}>
                  <td className="px-4 py-3 font-mono-tabular font-semibold">{c.code}</td>
                  <td className="px-4 py-3">{c.recipientEmail || '—'}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">{formatInr(c.initialBalanceInr)}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-semibold">{formatInr(c.currentBalanceInr)}</td>
                  <td className="px-4 py-3 uppercase font-mono-tabular">{c.status}</td>
                  <td className="px-4 py-3 text-right">
                    {c.status === 'active' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleVoid(c)}
                        className="border border-[#7A2E2A]/35 px-2.5 py-1 text-[10px] uppercase text-[#7A2E2A]"
                      >
                        Void
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {transactions.length > 0 && (
        <div className="border border-[#111111]/12 p-5">
          <h3 className="font-display text-2xl font-bold uppercase leading-none">
            Gift Card Ledger ({transactions.length})
          </h3>
          <div className="mt-3 divide-y divide-[#111111]/8">
            {transactions.slice(0, 20).map((t) => (
              <div key={t.id} className="flex justify-between py-2">
                <span>
                  <span className="font-mono-tabular font-semibold">{t.code}</span> · {t.type} · {t.note}
                </span>
                <span className="font-mono-tabular">
                  {t.amountInr >= 0 ? '+' : ''}
                  {formatInr(t.amountInr)} (Bal {formatInr(t.balanceAfterInr)})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

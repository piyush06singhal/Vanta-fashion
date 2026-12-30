import { FormEvent, useCallback, useEffect, useState } from 'react';
import { formatInr } from '../../data/catalog';
import { GiftCardRecord } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { fetchCustomerGiftCards, lookupGiftCardByCode } from '../../lib/growthStore';

export function MyGiftCardsSection() {
  const { user } = useAuth();
  const [cards, setCards] = useState<GiftCardRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [lookupInput, setLookupInput] = useState('');
  const [lookupResult, setLookupResult] = useState<GiftCardRecord | null>(null);
  const [lookupMsg, setLookupMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await fetchCustomerGiftCards(user.uid);
      setCards(list);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setLookupMsg(null);
    setLookupResult(null);
    try {
      const card = await lookupGiftCardByCode(lookupInput);
      if (!card) {
        setLookupMsg('No gift card found with that code.');
      } else {
        setLookupResult(card);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#111111]/14 pb-5">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
          Store Credit & Gift Cards
        </p>
        <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
          My Gift Cards
        </h2>
      </div>

      <div className="border border-[#111111]/18 bg-[#EAE6DE] p-5 text-xs leading-relaxed text-[#3B3935]">
        <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111]">
          Payment Gateway Required for Paid Gift Card Purchases
        </p>
        <p className="mt-1.5">
          VANTA currently operates in demonstration checkout mode without a live payment processor. Purchasing new digital gift cards is disabled until a payment gateway is connected. You can check the live balance of any admin-issued gift card below.
        </p>
      </div>

      <form onSubmit={(e) => void handleLookup(e)} className="max-w-md space-y-3">
        <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#4B4742]">
          Check Gift Card Balance
        </label>
        <div className="flex gap-2">
          <input
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
            placeholder="VGC-XXXX-XXXX"
            className="h-10 flex-1 border-b border-[#111111]/35 bg-transparent font-mono-tabular text-xs uppercase text-[#111111] placeholder-[#6B665F] outline-none focus:border-[#111111]"
          />
          <button
            type="submit"
            disabled={busy}
            className="h-10 bg-[#111111] px-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] disabled:opacity-50"
          >
            {busy ? 'Checking…' : 'Check'}
          </button>
        </div>
        {lookupMsg && <p className="text-xs text-[#6A2E2A]">{lookupMsg}</p>}
        {lookupResult && (
          <div className="border border-[#111111]/20 bg-[#F2F0EB] p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular font-semibold">{lookupResult.code}</span>
              <span className="border border-[#111111]/25 px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium uppercase text-[#111111]">
                {lookupResult.status}
              </span>
            </div>
            <p className="mt-2 font-display text-3xl font-bold leading-none">
              {formatInr(lookupResult.currentBalanceInr)}
            </p>
            <p className="mt-1 font-mono-tabular text-[10px] text-[#4B4742]">
              Initial value: {formatInr(lookupResult.initialBalanceInr)}
              {lookupResult.expiresAt ? ` · Expires ${lookupResult.expiresAt}` : ''}
            </p>
          </div>
        )}
      </form>

      <div>
        <h3 className="font-display text-2xl font-bold uppercase text-[#111111]">
          Cards Assigned to Your Account
        </h3>
        {loading ? (
          <p className="mt-3 text-xs uppercase tracking-[0.16em] text-[#595651]">Loading…</p>
        ) : cards.length === 0 ? (
          <p className="mt-3 text-sm text-[#595651]">
            No gift cards are currently assigned to your account.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {cards.map((c) => (
              <div key={c.code} className="border border-[#111111]/18 bg-[#EAE6DE]/50 p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-xs font-semibold">{c.code}</span>
                  <span className="border border-[#111111]/25 px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium uppercase text-[#111111]">
                    {c.status}
                  </span>
                </div>
                <p className="mt-3 font-display text-4xl font-bold leading-none">
                  {formatInr(c.currentBalanceInr)}
                </p>
                <p className="mt-1 font-mono-tabular text-[10px] text-[#4B4742]">
                  Issued {c.createdAt} · Initial {formatInr(c.initialBalanceInr)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

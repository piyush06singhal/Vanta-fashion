import { FormEvent, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { formatInr } from '../../data/catalog';
import {
  LoyaltyAccount,
  LoyaltyReward,
  LoyaltyRuleConfig,
  LoyaltyTransaction,
  UserProfile,
} from '../../types';
import {
  applyLoyaltyTransactionAdmin,
  deleteLoyaltyRewardAdmin,
  resolveRedemptionRequestAdmin,
  saveLoyaltyRewardAdmin,
  saveLoyaltyRulesAdmin,
} from '../../lib/growthStore';

interface AdminLoyaltyProps {
  rules: LoyaltyRuleConfig;
  rewards: LoyaltyReward[];
  accounts: LoyaltyAccount[];
  transactions: LoyaltyTransaction[];
  customers: UserProfile[];
  onChanged: (msg: string) => Promise<void>;
}

export function AdminLoyalty({
  rules,
  rewards,
  accounts,
  transactions,
  customers,
  onChanged,
}: AdminLoyaltyProps) {
  const [ruleDraft, setRuleDraft] = useState<LoyaltyRuleConfig>(rules);
  const [savingRules, setSavingRules] = useState(false);

  const [rewardDraft, setRewardDraft] = useState<LoyaltyReward>({
    id: '',
    title: '',
    description: '',
    pointsCost: 250,
    discountValueInr: 500,
    minOrderInr: 2500,
    active: true,
  });

  const [adjUid, setAdjUid] = useState('');
  const [adjPoints, setAdjPoints] = useState(50);
  const [adjDesc, setAdjDesc] = useState('');
  const [adjOrderRef, setAdjOrderRef] = useState('');
  const [adjError, setAdjError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const customerMap = new Map(customers.map((c) => [c.uid, c]));
  const pendingRedemptions = transactions.filter(
    (t) => t.type === 'redeem-request' && t.status === 'pending'
  );

  const handleSaveRules = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      await saveLoyaltyRulesAdmin(ruleDraft);
      await onChanged('Saved loyalty rules.');
    } finally {
      setSavingRules(false);
    }
  };

  const handleSaveReward = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveLoyaltyRewardAdmin(rewardDraft);
      setRewardDraft({
        id: '',
        title: '',
        description: '',
        pointsCost: 250,
        discountValueInr: 500,
        minOrderInr: 2500,
        active: true,
      });
      await onChanged('Saved loyalty reward.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjUid) {
      setAdjError('Select a customer account.');
      return;
    }
    setAdjError(null);
    setBusy(true);
    try {
      await applyLoyaltyTransactionAdmin({
        uid: adjUid,
        type: adjPoints < 0 ? 'reversal' : 'adjustment',
        points: adjPoints,
        description: adjDesc || 'Manual loyalty adjustment',
        sourceOrderRef: adjOrderRef.trim() || undefined,
        deterministicId: adjOrderRef.trim()
          ? `${adjPoints < 0 ? 'rev' : 'adj'}_${adjOrderRef.trim()}_${adjUid.slice(0, 6)}`
          : undefined,
      });
      setAdjDesc('');
      setAdjOrderRef('');
      await onChanged(`Adjusted loyalty balance by ${adjPoints} pts.`);
    } catch (err) {
      setAdjError(err instanceof Error ? err.message : 'Unable to adjust points.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 text-xs">
      <div className="border border-[#111111]/15 bg-[#EAE6DE] p-4 text-[#3B3935]">
        <strong>Anti-Abuse Guardrail:</strong> Customers cannot inflate their own points balance. Purchase points must only be issued for verified paid orders (not unpaid demonstration orders), and deterministic transaction IDs block duplicate credits or negative balances.
      </div>

      {/* Pending Redemption Requests */}
      {pendingRedemptions.length > 0 && (
        <section className="border border-[#111111]/18 p-5">
          <h2 className="font-display text-2xl font-bold uppercase leading-none">
            Pending Redemption Requests ({pendingRedemptions.length})
          </h2>
          <div className="mt-4 divide-y divide-[#111111]/10">
            {pendingRedemptions.map((tx) => {
              const cust = customerMap.get(tx.uid);
              return (
                <div key={tx.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-[#111111]">{tx.description}</p>
                    <p className="font-mono-tabular text-[10px] text-[#595651]">
                      {cust?.email || tx.uid} · {Math.abs(tx.points)} pts · {tx.createdAt}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void resolveRedemptionRequestAdmin({ tx, approve: true }).then(() =>
                          onChanged('Redemption approved.')
                        )
                      }
                      className="h-8 bg-[#111111] px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F2F0EB]"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void resolveRedemptionRequestAdmin({ tx, approve: false }).then(() =>
                          onChanged('Redemption rejected.')
                        )
                      }
                      className="h-8 border border-[#7A2E2A]/35 px-3 text-[10px] uppercase tracking-[0.14em] text-[#7A2E2A]"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Rules + Manual Adjustment */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={(e) => void handleSaveRules(e)} className="space-y-4 border border-[#111111]/14 p-5">
          <h2 className="border-b border-[#111111]/12 pb-2 font-display text-2xl font-bold uppercase leading-none">
            Earning Rules
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="font-mono-tabular text-[10px] uppercase text-[#595651]">Pts / ₹100</span>
              <input
                type="number"
                min={0}
                value={ruleDraft.pointsPerHundredInr}
                onChange={(e) => setRuleDraft({ ...ruleDraft, pointsPerHundredInr: Number(e.target.value) })}
                className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
              />
            </label>
            <label>
              <span className="font-mono-tabular text-[10px] uppercase text-[#595651]">Approved Review Bonus</span>
              <input
                type="number"
                min={0}
                value={ruleDraft.reviewBonusPoints}
                onChange={(e) => setRuleDraft({ ...ruleDraft, reviewBonusPoints: Number(e.target.value) })}
                className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
              />
            </label>
            <label>
              <span className="font-mono-tabular text-[10px] uppercase text-[#595651]">Referral Bonus</span>
              <input
                type="number"
                min={0}
                value={ruleDraft.referralBonusPoints}
                onChange={(e) => setRuleDraft({ ...ruleDraft, referralBonusPoints: Number(e.target.value) })}
                className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
              />
            </label>
            <label>
              <span className="font-mono-tabular text-[10px] uppercase text-[#595651]">Min Redeem Pts</span>
              <input
                type="number"
                min={1}
                value={ruleDraft.minRedeemPoints}
                onChange={(e) => setRuleDraft({ ...ruleDraft, minRedeemPoints: Number(e.target.value) })}
                className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
              />
            </label>
          </div>
          <label className="inline-flex items-center gap-2 uppercase tracking-[0.12em]">
            <input
              type="checkbox"
              checked={ruleDraft.enabled}
              onChange={(e) => setRuleDraft({ ...ruleDraft, enabled: e.target.checked })}
            />
            <span>Programme Enabled</span>
          </label>
          <button
            type="submit"
            disabled={savingRules}
            className="h-9 w-full bg-[#111111] text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]"
          >
            {savingRules ? 'Saving…' : 'Save Rules'}
          </button>
        </form>

        <form onSubmit={(e) => void handleAdjust(e)} className="space-y-4 border border-[#111111]/14 p-5">
          <h2 className="border-b border-[#111111]/12 pb-2 font-display text-2xl font-bold uppercase leading-none">
            Issue / Reverse Points
          </h2>
          {adjError && (
            <div className="border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-3 py-2 text-[#7A2E2A]">
              {adjError}
            </div>
          )}
          <select
            value={adjUid}
            onChange={(e) => setAdjUid(e.target.value)}
            className="h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2.5"
          >
            <option value="">Select customer…</option>
            {customers.map((c) => (
              <option key={c.uid} value={c.uid}>
                {c.fullName} ({c.email})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              required
              value={adjPoints}
              onChange={(e) => setAdjPoints(Number(e.target.value))}
              placeholder="+50 or -50"
              className="h-9 border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
            />
            <input
              value={adjOrderRef}
              onChange={(e) => setAdjOrderRef(e.target.value)}
              placeholder="Order Ref (dedupe key)"
              className="h-9 border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
            />
          </div>
          <input
            required
            value={adjDesc}
            onChange={(e) => setAdjDesc(e.target.value)}
            placeholder="Reason (e.g., Approved review bonus / refund reversal)"
            className="h-9 w-full border border-[#111111]/20 bg-transparent px-2.5"
          />
          <button
            type="submit"
            disabled={busy}
            className="h-9 w-full bg-[#111111] text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]"
          >
            Post Transaction
          </button>
        </form>
      </div>

      {/* Rewards Catalog CRUD */}
      <section className="space-y-4 border border-[#111111]/14 p-5">
        <h2 className="border-b border-[#111111]/12 pb-2 font-display text-2xl font-bold uppercase leading-none">
          Rewards Catalogue ({rewards.length})
        </h2>
        <form onSubmit={(e) => void handleSaveReward(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <input
            required
            value={rewardDraft.title}
            onChange={(e) => setRewardDraft({ ...rewardDraft, title: e.target.value })}
            placeholder="Reward title"
            className="h-9 border border-[#111111]/20 bg-transparent px-2.5 sm:col-span-2"
          />
          <input
            required
            type="number"
            min={1}
            value={rewardDraft.pointsCost}
            onChange={(e) => setRewardDraft({ ...rewardDraft, pointsCost: Number(e.target.value) })}
            placeholder="Points"
            className="h-9 border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
          />
          <input
            required
            type="number"
            min={0}
            value={rewardDraft.discountValueInr}
            onChange={(e) => setRewardDraft({ ...rewardDraft, discountValueInr: Number(e.target.value) })}
            placeholder="Value ₹"
            className="h-9 border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
          />
          <button
            type="submit"
            disabled={busy}
            className="h-9 bg-[#111111] px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB]"
          >
            Add Reward
          </button>
        </form>
        <div className="divide-y divide-[#111111]/10">
          {rewards.map((r) => (
            <div key={r.id} className="flex items-center justify-between py-2.5">
              <span>
                <strong>{r.title}</strong> · {r.pointsCost} pts · {formatInr(r.discountValueInr)}
              </span>
              <button
                type="button"
                onClick={() =>
                  void deleteLoyaltyRewardAdmin(r.id).then(() => onChanged(`Deleted reward ${r.title}.`))
                }
                className="border border-[#7A2E2A]/30 p-1.5 text-[#7A2E2A]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Member Balances */}
      <section className="overflow-x-auto border border-[#111111]/12">
        <table className="w-full text-left">
          <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Tier</th>
              <th className="px-4 py-3 text-right">Balance</th>
              <th className="px-4 py-3 text-right">Earned</th>
              <th className="px-4 py-3 text-right">Redeemed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#111111]/8">
            {accounts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#595651]">
                  No loyalty accounts recorded yet.
                </td>
              </tr>
            ) : (
              accounts.map((a) => (
                <tr key={a.uid}>
                  <td className="px-4 py-3">{customerMap.get(a.uid)?.email || a.uid}</td>
                  <td className="px-4 py-3 uppercase font-mono-tabular">{a.tier}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-semibold">{a.pointsBalance}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">{a.lifetimeEarned}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">{a.lifetimeRedeemed}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

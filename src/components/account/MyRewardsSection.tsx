import { useCallback, useEffect, useState } from 'react';
import { formatInr } from '../../data/catalog';
import {
  LoyaltyAccount,
  LoyaltyReward,
  LoyaltyRuleConfig,
  LoyaltyTransaction,
} from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import {
  DEFAULT_LOYALTY_RULES,
  fetchLoyaltyAccount,
  fetchLoyaltyRewards,
  fetchLoyaltyRules,
  fetchLoyaltyTransactions,
  requestRewardRedemption,
} from '../../lib/growthStore';

export function MyRewardsSection() {
  const { user, isVerified } = useAuth();
  const [account, setAccount] = useState<LoyaltyAccount | null>(null);
  const [rules, setRules] = useState<LoyaltyRuleConfig>(DEFAULT_LOYALTY_RULES);
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [acc, rl, rwd, txs] = await Promise.all([
        fetchLoyaltyAccount(user.uid),
        fetchLoyaltyRules(),
        fetchLoyaltyRewards(true),
        fetchLoyaltyTransactions(user.uid),
      ]);
      setAccount(acc);
      setRules(rl);
      setRewards(rwd);
      setTransactions(txs);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRedeem = async (reward: LoyaltyReward) => {
    if (!user || !isVerified) return;
    setBusyId(reward.id);
    setFeedback(null);
    try {
      await requestRewardRedemption({
        uid: user.uid,
        reward,
        currentBalance: account?.pointsBalance ?? 0,
      });
      setFeedback(`Redemption request submitted for "${reward.title}". Pending admin confirmation.`);
      await load();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to request redemption.');
    } finally {
      setBusyId(null);
    }
  };

  const balance = account?.pointsBalance ?? 0;

  return (
    <div className="space-y-8">
      <div className="border-b border-[#111111]/14 pb-5">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
          VANTA Loyalty Programme
        </p>
        <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
          My Rewards
        </h2>
      </div>

      {loading ? (
        <p className="text-xs uppercase tracking-[0.16em] text-[#595651]">Loading rewards…</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 border-t border-b border-[#111111]/14 py-7 sm:grid-cols-3">
            <div>
              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                Available Points
              </p>
              <p className="mt-2 font-display text-5xl font-bold leading-none tabular-nums">
                {balance}
              </p>
            </div>
            <div>
              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                Lifetime Earned
              </p>
              <p className="mt-2 font-display text-5xl font-bold leading-none tabular-nums">
                {account?.lifetimeEarned ?? 0}
              </p>
            </div>
            <div>
              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                Tier
              </p>
              <p className="mt-2 font-display text-4xl font-bold uppercase leading-none">
                {account?.tier ?? 'Obsidian'}
              </p>
            </div>
          </div>

          <div className="border border-[#111111]/14 bg-[#EAE6DE] p-5 text-xs leading-relaxed text-[#3B3935]">
            <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111]">
              How Points Work
            </p>
            <p className="mt-1.5">
              Earn rate: {rules.pointsPerHundredInr} pt per ₹100 on verified paid orders (not issued on unpaid preview orders),{' '}
              {rules.reviewBonusPoints} pts for approved reviews, and {rules.referralBonusPoints} pts per qualified referral.
              Minimum redemption: {rules.minRedeemPoints} pts.
            </p>
          </div>

          {feedback && (
            <div className="border border-[#111111]/20 bg-[#EAE6DE] px-4 py-3 text-xs text-[#111111]">
              {feedback}
            </div>
          )}

          {/* Rewards Catalogue */}
          <div>
            <h3 className="font-display text-2xl font-bold uppercase text-[#111111]">
              Available Rewards
            </h3>
            {rewards.length === 0 ? (
              <p className="mt-3 text-sm text-[#595651]">
                No rewards are currently published. Check back after the next Archive release.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {rewards.map((rwd) => {
                  const canAfford = balance >= rwd.pointsCost && rules.enabled && isVerified;
                  return (
                    <div
                      key={rwd.id}
                      className="flex flex-col justify-between border border-[#111111]/15 p-5"
                    >
                      <div>
                        <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                          {rwd.pointsCost} pts · Worth {formatInr(rwd.discountValueInr)}
                        </p>
                        <h4 className="mt-2 font-display text-2xl font-bold uppercase leading-none">
                          {rwd.title}
                        </h4>
                        <p className="mt-2 text-xs leading-relaxed text-[#3B3935]">
                          {rwd.description}
                        </p>
                        {rwd.minOrderInr > 0 && (
                          <p className="mt-1.5 font-mono-tabular text-[10px] text-[#595651]">
                            Min order: {formatInr(rwd.minOrderInr)}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford || busyId === rwd.id}
                        onClick={() => void handleRedeem(rwd)}
                        className="mt-5 h-10 bg-[#111111] text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] disabled:opacity-35"
                      >
                        {busyId === rwd.id
                          ? 'Submitting…'
                          : balance >= rwd.pointsCost
                            ? 'Request Redemption'
                            : `Need ${rwd.pointsCost - balance} More Pts`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ledger History */}
          <div>
            <h3 className="font-display text-2xl font-bold uppercase text-[#111111]">
              Points History
            </h3>
            {transactions.length === 0 ? (
              <p className="mt-3 text-sm text-[#595651]">No points transactions recorded yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#111111]/12 border-t border-b border-[#111111]/12 text-xs">
                {transactions.map((tx) => (
                  <div key={tx.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div>
                      <p className="font-medium text-[#111111]">{tx.description}</p>
                      <p className="font-mono-tabular text-[10px] uppercase text-[#595651]">
                        {tx.createdAt} · {tx.type} · {tx.status}
                      </p>
                    </div>
                    <span
                      className={`font-mono-tabular font-semibold ${
                        tx.points > 0 ? 'text-[#1F5A34]' : 'text-[#111111]'
                      }`}
                    >
                      {tx.points > 0 ? '+' : ''}
                      {tx.points} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

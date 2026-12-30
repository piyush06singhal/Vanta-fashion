import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { formatInr } from '../../data/catalog';
import { ReferralCodeRecord, ReferralRecord, ReferralRuleConfig } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import {
  DEFAULT_REFERRAL_RULES,
  claimReferralCode,
  fetchCustomerReferrals,
  fetchReferralRules,
  getOrCreateCustomerReferralCode,
} from '../../lib/growthStore';

export function MyReferralsSection() {
  const { user, profile, isVerified } = useAuth();
  const [rules, setRules] = useState<ReferralRuleConfig>(DEFAULT_REFERRAL_RULES);
  const [myCode, setMyCode] = useState<ReferralCodeRecord | null>(null);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [claimInput, setClaimInput] = useState(() => {
    try {
      return window.localStorage.getItem('vanta_pending_ref_v1') ?? '';
    } catch {
      return '';
    }
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [rl, refs] = await Promise.all([
        fetchReferralRules(),
        fetchCustomerReferrals(user.uid),
      ]);
      setRules(rl);
      setReferrals(refs);
      if (isVerified) {
        const codeDoc = await getOrCreateCustomerReferralCode({
          uid: user.uid,
          fullName: profile?.fullName || user.displayName || 'VANTA',
        });
        setMyCode(codeDoc);
      }
    } catch {
      // ignore initial code read errors if unverified
    } finally {
      setLoading(false);
    }
  }, [user, profile?.fullName, isVerified]);

  useEffect(() => {
    void load();
  }, [load]);

  const shareLink =
    myCode && typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}#ref/${myCode.code}`
      : '';

  const handleCopy = () => {
    if (!shareLink) return;
    if (!navigator.clipboard?.writeText) {
      setFeedback(`Invite link ready to copy: ${shareLink}`);
      return;
    }
    void navigator.clipboard
      .writeText(shareLink)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        setFeedback(`Invite link ready to copy: ${shareLink}`);
      });
  };

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) return;
    setBusy(true);
    setFeedback(null);
    try {
      await claimReferralCode({
        rawCode: claimInput,
        refereeUid: user.uid,
        refereeEmail: user.email ?? '',
      });
      try {
        window.localStorage.removeItem('vanta_pending_ref_v1');
      } catch {
        // ignore
      }
      setClaimInput('');
      setFeedback('Referral claim recorded as pending. Rewards issue only after a qualifying order is verified by VANTA operations.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to apply referral code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#111111]/14 pb-5">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
          Client Invitations
        </p>
        <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
          My Referrals
        </h2>
      </div>

      {loading ? (
        <p className="text-xs uppercase tracking-[0.16em] text-[#595651]">Loading referrals…</p>
      ) : (
        <>
          <div className="border border-[#111111]/16 bg-[#EAE6DE] p-6">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
              Your Referral Code
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <p className="font-display text-4xl font-bold uppercase tracking-[0.04em] text-[#111111]">
                {myCode?.code ?? (isVerified ? 'Unavailable' : 'Verify email to generate')}
              </p>
              {shareLink && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex h-10 items-center gap-2 bg-[#111111] px-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Link Copied' : 'Copy Invite Link'}</span>
                </button>
              )}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[#3B3935]">
              Referrer reward: <strong>{rules.referrerRewardPoints} pts</strong> once a referred client places a verified qualifying order of at least{' '}
              <strong>{formatInr(rules.minQualifyingOrderInr)}</strong>. Max {rules.maxReferralsPerUser} referrals per account. Opening a link alone never issues rewards.
            </p>
          </div>

          {feedback && (
            <div className="border border-[#111111]/20 bg-[#EAE6DE] px-4 py-3 text-xs text-[#111111]">
              {feedback}
            </div>
          )}

          <form onSubmit={(e) => void handleClaim(e)} className="max-w-md space-y-2.5">
            <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#4B4742]">
              Were You Referred by a Client?
            </label>
            <div className="flex gap-2">
              <input
                value={claimInput}
                onChange={(e) => setClaimInput(e.target.value.toUpperCase())}
                placeholder="VANTA-XXXX-XXXX"
                className="h-10 flex-1 border-b border-[#111111]/35 bg-transparent font-mono-tabular text-xs uppercase text-[#111111] placeholder-[#6B665F] outline-none focus:border-[#111111]"
              />
              <button
                type="submit"
                disabled={busy || !isVerified}
                className="h-10 border border-[#111111]/30 px-5 text-[10px] font-semibold uppercase tracking-[0.16em] hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-45"
              >
                Apply
              </button>
            </div>
          </form>

          <div>
            <h3 className="font-display text-2xl font-bold uppercase text-[#111111]">
              Referral Activity ({referrals.length})
            </h3>
            {referrals.length === 0 ? (
              <p className="mt-3 text-sm text-[#4B4742]">No referrals tracked yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#111111]/12 border-t border-b border-[#111111]/12 text-xs">
                {referrals.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div>
                      <p className="font-medium text-[#111111]">
                        {r.refereeEmail || 'Referred client'}
                      </p>
                      <p className="font-mono-tabular text-[10px] uppercase text-[#4B4742]">
                        {r.createdAt} · Code {r.code}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {r.rewardPointsIssued > 0 && (
                        <span className="font-mono-tabular text-[#1F5A34]">
                          +{r.rewardPointsIssued} pts
                        </span>
                      )}
                      <span className="border border-[#111111]/25 px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium uppercase text-[#111111]">
                        {r.status}
                      </span>
                    </div>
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

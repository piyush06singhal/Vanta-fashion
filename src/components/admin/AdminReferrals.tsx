import { FormEvent, useState } from 'react';
import { formatInr } from '../../data/catalog';
import { ReferralCodeRecord, ReferralRecord, ReferralRuleConfig } from '../../types';
import {
  saveReferralRulesAdmin,
  toggleReferralCodeAdmin,
  updateReferralStatusAdmin,
} from '../../lib/growthStore';

interface AdminReferralsProps {
  rules: ReferralRuleConfig;
  codes: ReferralCodeRecord[];
  referrals: ReferralRecord[];
  onChanged: (msg: string) => Promise<void>;
}

export function AdminReferrals({ rules, codes, referrals, onChanged }: AdminReferralsProps) {
  const [draft, setDraft] = useState<ReferralRuleConfig>(rules);
  const [busy, setBusy] = useState(false);

  const handleSaveRules = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveReferralRulesAdmin(draft);
      await onChanged('Saved referral programme rules.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      <form onSubmit={(e) => void handleSaveRules(e)} className="grid grid-cols-1 gap-3 border border-[#111111]/14 p-5 sm:grid-cols-4">
        <h2 className="sm:col-span-4 border-b border-[#111111]/10 pb-2 font-display text-2xl font-bold uppercase leading-none">
          Referral Rules
        </h2>
        <label>
          <span className="font-mono-tabular text-[10px] uppercase text-[#595651]">Referrer Pts</span>
          <input
            type="number"
            min={0}
            value={draft.referrerRewardPoints}
            onChange={(e) => setDraft({ ...draft, referrerRewardPoints: Number(e.target.value) })}
            className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
          />
        </label>
        <label>
          <span className="font-mono-tabular text-[10px] uppercase text-[#595651]">Min Order (₹)</span>
          <input
            type="number"
            min={0}
            value={draft.minQualifyingOrderInr}
            onChange={(e) => setDraft({ ...draft, minQualifyingOrderInr: Number(e.target.value) })}
            className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
          />
        </label>
        <label>
          <span className="font-mono-tabular text-[10px] uppercase text-[#595651]">Max / Customer</span>
          <input
            type="number"
            min={1}
            value={draft.maxReferralsPerUser}
            onChange={(e) => setDraft({ ...draft, maxReferralsPerUser: Number(e.target.value) })}
            className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-2.5 font-mono-tabular"
          />
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={busy}
            className="h-9 w-full bg-[#111111] text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB]"
          >
            Save Rules
          </button>
        </div>
      </form>

      <div className="overflow-x-auto border border-[#111111]/12">
        <table className="w-full text-left">
          <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Referee</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Reward</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#111111]/8">
            {referrals.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#595651]">
                  No referral claims tracked yet. Min qualifying order: {formatInr(rules.minQualifyingOrderInr)}.
                </td>
              </tr>
            ) : (
              referrals.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono-tabular font-semibold">{r.code}</td>
                  <td className="px-4 py-3">{r.refereeEmail || r.refereeUid}</td>
                  <td className="px-4 py-3 uppercase font-mono-tabular">{r.status}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">{r.rewardPointsIssued} pts</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      {r.status !== 'rewarded' && (
                        <button
                          type="button"
                          onClick={() =>
                            void updateReferralStatusAdmin({
                              referral: r,
                              status: 'rewarded',
                              issuePoints: rules.referrerRewardPoints,
                            }).then(() => onChanged(`Issued ${rules.referrerRewardPoints} pts for ${r.code}.`))
                          }
                          className="bg-[#111111] px-2.5 py-1 text-[10px] uppercase text-[#F2F0EB]"
                        >
                          Approve & Reward
                        </button>
                      )}
                      {r.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() =>
                            void updateReferralStatusAdmin({ referral: r, status: 'rejected' }).then(() =>
                              onChanged(`Rejected referral ${r.code}.`)
                            )
                          }
                          className="border border-[#7A2E2A]/35 px-2.5 py-1 text-[10px] uppercase text-[#7A2E2A]"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {codes.length > 0 && (
        <div className="border border-[#111111]/12 p-5">
          <h3 className="font-display text-2xl font-bold uppercase leading-none">
            Issued Referral Codes ({codes.length})
          </h3>
          <div className="mt-3 divide-y divide-[#111111]/8">
            {codes.map((c) => (
              <div key={c.code} className="flex items-center justify-between py-2.5">
                <span>
                  <span className="font-mono-tabular font-semibold">{c.code}</span> · {c.ownerName}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void toggleReferralCodeAdmin(c.code, !c.active).then(() =>
                      onChanged(`Code ${c.code} ${c.active ? 'disabled' : 're-enabled'}.`)
                    )
                  }
                  className="border border-[#111111]/25 px-2.5 py-1 text-[10px] uppercase"
                >
                  {c.active ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import { FormEvent, useEffect, useState } from 'react';
import { NotificationPreferences } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  saveNotificationPreferences,
} from '../../lib/growthStore';

export function MyPreferencesSection() {
  const { user, profile, isVerified, reloadCustomerData } = useAuth();
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.notificationPreferences) {
      setPrefs({
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        ...profile.notificationPreferences,
      });
    }
  }, [profile?.notificationPreferences]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) return;
    setSaving(true);
    setMessage(null);
    try {
      await saveNotificationPreferences(user.uid, prefs);
      await reloadCustomerData();
      setMessage('Communication preferences saved.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const rows: {
    key: keyof Omit<NotificationPreferences, 'updatedAt'>;
    label: string;
    desc: string;
  }[] = [
    {
      key: 'orderUpdates',
      label: 'Order & Fulfillment Updates',
      desc: 'In-app confirmations, status updates, cancellations, and manual tracking entries.',
    },
    {
      key: 'loyaltyUpdates',
      label: 'Loyalty & Rewards Activity',
      desc: 'Points earned, redemption approvals, and balance adjustments.',
    },
    {
      key: 'referralUpdates',
      label: 'Referral Programme Updates',
      desc: 'Updates when a referred client claim qualifies or is rewarded.',
    },
    {
      key: 'marketingEmails',
      label: 'Promotional Campaigns & Drop Alerts',
      desc: 'Explicit marketing consent. Sent only when an email provider is configured.',
    },
    {
      key: 'abandonedCartEmails',
      label: 'Abandoned Bag Reminders',
      desc: 'Consent to include your account bag in future scheduled recovery emails.',
    },
  ];

  return (
    <form onSubmit={(e) => void handleSave(e)} className="max-w-2xl space-y-6">
      <div className="border-b border-[#111111]/14 pb-5">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
          Consent & Channels
        </p>
        <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
          My Preferences
        </h2>
      </div>

      {message && (
        <div className="border border-[#111111]/20 bg-[#EAE6DE] px-4 py-3 text-xs text-[#111111]">
          {message}
        </div>
      )}

      <div className="divide-y divide-[#111111]/12 border-t border-b border-[#111111]/12">
        {rows.map((row) => (
          <label
            key={row.key}
            className="flex cursor-pointer items-start justify-between gap-4 py-5"
          >
            <div>
              <p className="text-sm font-semibold text-[#111111]">{row.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#595651]">{row.desc}</p>
            </div>
            <input
              type="checkbox"
              checked={prefs[row.key]}
              onChange={(e) => setPrefs((prev) => ({ ...prev, [row.key]: e.target.checked }))}
              className="mt-1 h-4 w-4 accent-[#111111]"
            />
          </label>
        ))}
      </div>

      <button
        type="submit"
        disabled={saving || !isVerified}
        className="h-11 bg-[#111111] px-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] disabled:opacity-45"
      >
        {saving ? 'Saving…' : 'Save Preferences'}
      </button>
    </form>
  );
}

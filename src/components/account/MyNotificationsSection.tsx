import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { NotificationRecord } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { fetchCustomerNotifications, markNotificationRead } from '../../lib/growthStore';

interface MyNotificationsSectionProps {
  onOpenLink?: (hash: string) => void;
}

export function MyNotificationsSection({ onOpenLink }: MyNotificationsSectionProps) {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await fetchCustomerNotifications(user.uid);
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarkRead = async (id: string) => {
    if (!user) return;
    await markNotificationRead(user.uid, id);
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, read: true } : it)));
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#111111]/14 pb-5">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
          Account Updates
        </p>
        <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
          My Notifications
        </h2>
        <p className="mt-2 text-xs text-[#595651]">
          In-app notifications are generated for orders, manual tracking updates, review moderation, loyalty credits, and referral activity. Email delivery requires a configured server email provider.
        </p>
      </div>

      {loading ? (
        <p className="text-xs uppercase tracking-[0.16em] text-[#595651]">Loading notifications…</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center border-t border-b border-[#111111]/12 py-14 text-center">
          <Bell className="h-5 w-5 text-[#595651]" />
          <p className="mt-3 text-sm text-[#595651]">No notifications yet.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#111111]/12 border-t border-b border-[#111111]/12">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-start justify-between gap-4 py-5 ${
                n.read ? 'bg-transparent' : 'bg-[#EAE6DE]/45 px-4'
              }`}
            >
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="border border-[#111111]/25 px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium uppercase text-[#111111]">
                    {n.category}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[#4B4742]">
                    {n.createdAt}
                  </span>
                  {!n.read && (
                    <span
                      className="inline-block h-2 w-2 bg-[#111111]"
                      aria-label="Unread"
                    />
                  )}
                </div>
                <p className="mt-2 text-sm font-semibold text-[#111111]">{n.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#2F2D29]">{n.message}</p>
                {n.emailDeliveryStatus === 'not-configured' && (
                  <p className="mt-1 font-mono-tabular text-[10px] text-[#4B4742]">
                    Email not sent — email provider not configured.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {n.linkHash && onOpenLink && (
                  <button
                    type="button"
                    onClick={() => onOpenLink(n.linkHash!)}
                    className="h-9 border border-[#111111]/28 px-3.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB]"
                  >
                    View
                  </button>
                )}
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(n.id)}
                    className="inline-flex h-9 items-center gap-1.5 bg-[#111111] px-3.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F2F0EB]"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Mark Read</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

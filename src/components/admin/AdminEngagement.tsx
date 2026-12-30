import { formatInr } from '../../data/catalog';
import {
  AbandonedCartRecord,
  GiftCardRecord,
  LoyaltyAccount,
  PreviewOrder,
  ProductReview,
  PromotionRecord,
  ReferralRecord,
  UserProfile,
} from '../../types';

interface AdminEngagementProps {
  customers: UserProfile[];
  orders: PreviewOrder[];
  reviews: ProductReview[];
  loyaltyAccounts: LoyaltyAccount[];
  giftCards: GiftCardRecord[];
  referrals: ReferralRecord[];
  abandonedCarts: AbandonedCartRecord[];
  promotions: PromotionRecord[];
}

export function AdminEngagement({
  customers,
  orders,
  reviews,
  loyaltyAccounts,
  giftCards,
  referrals,
  abandonedCarts,
  promotions,
}: AdminEngagementProps) {
  const activeOrders = orders.filter((o) => o.orderStatus !== 'cancelled');
  const ordersByUid = new Map<string, number>();
  for (const o of activeOrders) {
    if (!o.userId) continue;
    ordersByUid.set(o.userId, (ordersByUid.get(o.userId) ?? 0) + 1);
  }
  const buyingCustomers = ordersByUid.size;
  const repeatCustomers = Array.from(ordersByUid.values()).filter((cnt) => cnt >= 2).length;
  const repeatRate = buyingCustomers > 0 ? Math.round((repeatCustomers / buyingCustomers) * 100) : null;

  const totalPointsOutstanding = loyaltyAccounts.reduce((s, a) => s + a.pointsBalance, 0);
  const giftCardOutstanding = giftCards
    .filter((g) => g.status === 'active')
    .reduce((s, g) => s + g.currentBalanceInr, 0);
  const pendingReviews = reviews.filter((r) => r.status === 'pending').length;
  const unconvertedCarts = abandonedCarts.filter((c) => !c.converted && c.itemsCount > 0);
  const abandonedValue = unconvertedCarts.reduce((s, c) => s + c.subtotalInr, 0);
  const promoUsedCount = promotions.reduce((s, p) => s + p.usedCount, 0);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#111111]/12 pb-4 text-xs text-[#595651]">
        Real-time retention and growth metrics computed strictly from recorded Firestore documents. Unavailable external signals are explicitly labeled.
      </div>

      <div className="grid grid-cols-1 gap-px border border-[#111111]/12 bg-[#111111]/12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            Repeat Purchase Rate
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {repeatRate !== null ? `${repeatRate}%` : 'Insufficient Data'}
          </p>
          <p className="mt-1 text-[11px] text-[#595651]">
            {repeatCustomers} repeat / {buyingCustomers} ordering clients
          </p>
        </div>

        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            Reviews (Pending / Total)
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {pendingReviews} / {reviews.length}
          </p>
          <p className="mt-1 text-[11px] text-[#595651]">
            {reviews.filter((r) => r.status === 'approved').length} approved publicly
          </p>
        </div>

        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            Outstanding Loyalty Pts
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {totalPointsOutstanding.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-[#595651]">
            Across {loyaltyAccounts.length} loyalty accounts
          </p>
        </div>

        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            Active Gift Card Liability
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {formatInr(giftCardOutstanding)}
          </p>
          <p className="mt-1 text-[11px] text-[#595651]">
            Admin-issued store credits
          </p>
        </div>

        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            Abandoned Bag Value
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {formatInr(abandonedValue)}
          </p>
          <p className="mt-1 text-[11px] text-[#595651]">
            {unconvertedCarts.length} unconverted authenticated carts
          </p>
        </div>

        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            Referrals Tracked
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {referrals.length}
          </p>
          <p className="mt-1 text-[11px] text-[#595651]">
            {referrals.filter((r) => r.status === 'rewarded').length} rewarded
          </p>
        </div>

        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            Marketing Opt-In Rate
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {customers.length > 0
              ? `${Math.round((customers.filter((c) => c.marketingConsent).length / customers.length) * 100)}%`
              : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[#595651]">
            {customers.filter((c) => c.marketingConsent).length} of {customers.length} clients
          </p>
        </div>

        <div className="bg-[#F2F0EB] p-5">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            Promo Redemptions Logged
          </p>
          <p className="mt-3 font-display text-4xl font-bold leading-none tabular-nums">
            {promoUsedCount}
          </p>
          <p className="mt-1 text-[11px] text-[#595651]">
            Across {promotions.length} configured codes
          </p>
        </div>
      </div>
    </div>
  );
}

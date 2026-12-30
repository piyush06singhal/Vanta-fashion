import { useMemo, useState } from 'react';
import { Check, EyeOff, Star, Trash2 } from 'lucide-react';
import { ProductReview, ReviewStatus } from '../../types';
import { deleteReview, moderateReviewAdmin } from '../../lib/growthStore';

interface AdminReviewsProps {
  reviews: ProductReview[];
  onChanged: (msg: string) => Promise<void>;
}

export function AdminReviews({ reviews, onChanged }: AdminReviewsProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all');
  const [ratingFilter, setRatingFilter] = useState<'all' | number>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (ratingFilter !== 'all' && r.rating !== ratingFilter) return false;
      return true;
    });
  }, [reviews, statusFilter, ratingFilter]);

  const handleModerate = async (review: ProductReview, status: ReviewStatus) => {
    setBusyId(review.id);
    try {
      await moderateReviewAdmin({
        review,
        status,
        moderationNote: noteById[review.id],
      });
      await onChanged(`Review on "${review.productName}" set to ${status}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (review: ProductReview) => {
    setBusyId(review.id);
    try {
      await deleteReview(review.id, true);
      await onChanged(`Deleted review by ${review.authorName}.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111111]/14 pb-4">
        <p className="text-xs text-[#4B4742]">
          Only verified-purchase reviews from non-cancelled orders can enter this moderation queue.
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ReviewStatus)}
            className="h-10 border border-[#111111]/25 bg-[#F2F0EB] px-3 text-[11px] uppercase tracking-[0.14em] text-[#111111]"
          >
            <option value="all">All Status ({reviews.length})</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="hidden">Hidden</option>
            <option value="removed">Removed</option>
          </select>
          <select
            value={String(ratingFilter)}
            onChange={(e) =>
              setRatingFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="h-10 border border-[#111111]/25 bg-[#F2F0EB] px-3 text-[11px] uppercase tracking-[0.14em] text-[#111111]"
          >
            <option value="all">All Ratings</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{n} Stars</option>
            ))}
          </select>
          {(statusFilter !== 'all' || ratingFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setRatingFilter('all');
              }}
              className="h-10 border border-[#111111]/25 px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#4B4742] hover:border-[#111111] hover:text-[#111111]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[#111111]/12 py-14 text-center text-sm text-[#595651]">
          No reviews match the selected filters.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rev) => (
            <div key={rev.id} className="border border-[#111111]/14 p-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular font-semibold uppercase text-[#111111]">
                      {rev.productName}
                    </span>
                    <span className="border border-[#111111]/25 px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium uppercase text-[#111111]">
                      {rev.status}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#4B4742]">
                      Order {rev.orderRef} · {rev.createdAt}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 pt-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${
                          s <= rev.rating ? 'fill-[#111111] text-[#111111]' : 'text-[#111111]/20'
                        }`}
                      />
                    ))}
                    <span className="ml-2 text-[#4B4742]">by {rev.authorName}</span>
                  </div>
                  <p className="pt-1.5 text-sm font-semibold text-[#111111]">{rev.title}</p>
                  <p className="max-w-3xl leading-relaxed text-[#2F2D29]">{rev.body}</p>
                </div>

                <div className="flex flex-col gap-2 sm:items-end">
                  <input
                    value={noteById[rev.id] ?? rev.moderationNote ?? ''}
                    onChange={(e) => setNoteById((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                    placeholder="Optional moderation note"
                    className="h-9 w-56 border border-[#111111]/25 bg-transparent px-3 text-[11px] text-[#111111] placeholder-[#6B665F] outline-none focus:border-[#111111]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === rev.id}
                      onClick={() => void handleModerate(rev, 'approved')}
                      className="inline-flex h-8 items-center gap-1 bg-[#111111] px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F2F0EB] disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rev.id}
                      onClick={() => void handleModerate(rev, 'hidden')}
                      className="inline-flex h-8 items-center gap-1 border border-[#111111]/25 px-2.5 text-[10px] uppercase tracking-[0.12em] disabled:opacity-50"
                    >
                      <EyeOff className="h-3 w-3" />
                      <span>Hide</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rev.id}
                      onClick={() => void handleDelete(rev)}
                      className="inline-flex h-8 items-center gap-1 border border-[#7A2E2A]/35 px-2.5 text-[10px] uppercase tracking-[0.12em] text-[#7A2E2A] disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

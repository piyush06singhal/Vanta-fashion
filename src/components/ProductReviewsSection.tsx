import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Star, Trash2 } from 'lucide-react';
import { PreviewOrder, Product, ProductReview } from '../types';
import { useAuth } from '../contexts/AuthContext';
import {
  buildReviewId,
  deleteReview,
  fetchApprovedProductReviews,
  fetchCustomerReviews,
  submitProductReview,
  updateOwnReview,
} from '../lib/growthStore';

interface ProductReviewsSectionProps {
  product: Product;
}

export function ProductReviewsSection({ product }: ProductReviewsSectionProps) {
  const { user, profile, orders, isVerified } = useAuth();
  const [approvedReviews, setApprovedReviews] = useState<ProductReview[]>([]);
  const [myReviews, setMyReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingReview, setEditingReview] = useState<ProductReview | null>(null);
  const [selectedOrderRef, setSelectedOrderRef] = useState('');
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const pub = await fetchApprovedProductReviews(product.id);
      setApprovedReviews(pub);
      if (user) {
        const mine = await fetchCustomerReviews(user.uid).catch(() => [] as ProductReview[]);
        setMyReviews(mine.filter((r) => r.productId === product.id));
      } else {
        setMyReviews([]);
      }
    } finally {
      setLoading(false);
    }
  }, [product.id, user]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  // Eligible orders belonging to this authenticated user containing this product and not cancelled
  const eligibleOrders = useMemo(() => {
    if (!user || !isVerified) return [];
    const existingIds = new Set(myReviews.map((r) => r.id));
    return orders.filter((o: PreviewOrder) => {
      if (o.userId !== user.uid) return false;
      if (o.orderStatus === 'cancelled') return false;
      const containsProduct = (o.items ?? []).some((it) => it.productId === product.id);
      if (!containsProduct) return false;
      return !existingIds.has(buildReviewId(user.uid, o.orderRef, product.id));
    });
  }, [orders, user, isVerified, myReviews, product.id]);

  useEffect(() => {
    if (eligibleOrders.length > 0 && !selectedOrderRef) {
      setSelectedOrderRef(eligibleOrders[0].orderRef);
    }
  }, [eligibleOrders, selectedOrderRef]);

  const avgRating = useMemo(() => {
    if (approvedReviews.length === 0) return null;
    const sum = approvedReviews.reduce((s, r) => s + r.rating, 0);
    return sum / approvedReviews.length;
  }, [approvedReviews]);

  const visibleReviews = useMemo(() => {
    if (ratingFilter === 'all') return approvedReviews;
    return approvedReviews.filter((r) => r.rating === ratingFilter);
  }, [approvedReviews, ratingFilter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      if (editingReview) {
        await updateOwnReview({
          reviewId: editingReview.id,
          rating,
          title,
          body,
        });
        setFeedback('Review updated and returned to moderation queue.');
      } else {
        if (!selectedOrderRef) {
          throw new Error('Select an eligible order containing this garment.');
        }
        await submitProductReview({
          userId: user.uid,
          authorName: profile?.fullName || user.displayName || 'VANTA Client',
          orderRef: selectedOrderRef,
          productId: product.id,
          productName: product.name,
          rating,
          title,
          body,
        });
        setFeedback('Thank you. Your verified-purchase review is awaiting moderation.');
      }
      setEditingReview(null);
      setTitle('');
      setBody('');
      setRating(5);
      setShowForm(false);
      await loadReviews();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (reviewId: string) => {
    setBusy(true);
    setError(null);
    try {
      await deleteReview(reviewId, false);
      setFeedback('Review removed.');
      await loadReviews();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete review.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id="reviews"
      className="border-t border-[#111111]/14 bg-[#F2F0EB] py-16 md:py-24"
      aria-label="Customer Reviews"
    >
      <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
        <div className="flex flex-col justify-between gap-6 border-b border-[#111111]/14 pb-8 md:flex-row md:items-end">
          <div>
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#595651]">
              Verified Feedback
            </span>
            <h2 className="mt-2 font-display text-[clamp(2.2rem,4.5vw,3.6rem)] font-bold uppercase leading-[0.9] text-[#111111]">
              Reviews & Ratings.
            </h2>
            <p className="mt-3 text-xs text-[#595651]">
              {avgRating !== null ? (
                <span className="inline-flex items-center gap-2 font-mono-tabular text-[#111111]">
                  <Star className="h-3.5 w-3.5 fill-[#111111] text-[#111111]" />
                  <span>{avgRating.toFixed(1)} / 5.0</span>
                  <span className="text-[#595651]">
                    · {approvedReviews.length}{' '}
                    {approvedReviews.length === 1 ? 'verified review' : 'verified reviews'}
                  </span>
                </span>
              ) : (
                'No published reviews yet. Only authenticated customers with non-cancelled orders can review.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {approvedReviews.length > 0 && (
              <div className="flex border border-[#111111]/20">
                {(['all', 5, 4, 3, 2, 1] as const).map((lvl) => (
                  <button
                    key={String(lvl)}
                    type="button"
                    onClick={() => setRatingFilter(lvl)}
                    className={`px-3 py-2 font-mono-tabular text-[10px] uppercase tracking-[0.12em] transition-colors ${
                      ratingFilter === lvl
                        ? 'bg-[#111111] text-[#F2F0EB]'
                        : 'text-[#595651] hover:text-[#111111]'
                    }`}
                  >
                    {lvl === 'all' ? 'All' : `${lvl}★`}
                  </button>
                ))}
              </div>
            )}
            {eligibleOrders.length > 0 && !showForm && (
              <button
                type="button"
                onClick={() => {
                  setEditingReview(null);
                  setError(null);
                  setFeedback(null);
                  setShowForm(true);
                }}
                className="h-10 bg-[#111111] px-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
              >
                Write a Review
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className="mt-6 border border-[#111111]/20 bg-[#EAE6DE] px-4 py-3 text-xs text-[#111111]"
          >
            {feedback}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="mt-6 border border-[#7A2E2A]/40 bg-[#F8EAE8] px-4 py-3 text-xs text-[#6A2E2A]"
          >
            {error}
          </div>
        )}

        {/* Review Submission / Edit Form */}
        {showForm && user && isVerified && (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="mt-8 border border-[#111111]/18 bg-[#EAE6DE] p-6 md:p-8"
          >
            <div className="flex items-center justify-between border-b border-[#111111]/12 pb-3">
              <h3 className="font-display text-2xl font-bold uppercase leading-none">
                {editingReview ? 'Edit Your Review' : `Review ${product.name}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingReview(null);
                }}
                className="text-[10px] uppercase tracking-[0.16em] text-[#595651] hover:text-[#111111]"
              >
                Cancel
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              {!editingReview && (
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Eligible Order
                  </label>
                  <select
                    value={selectedOrderRef}
                    onChange={(e) => setSelectedOrderRef(e.target.value)}
                    className="mt-2 h-10 w-full border border-[#111111]/25 bg-[#F2F0EB] px-3 font-mono-tabular text-xs outline-none"
                  >
                    {eligibleOrders.map((o) => (
                      <option key={o.orderRef} value={o.orderRef}>
                        {o.orderRef} ({o.createdAt})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Rating
                </label>
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} out of 5`}
                      className="p-1"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= rating
                            ? 'fill-[#111111] text-[#111111]'
                            : 'text-[#111111]/25'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 font-mono-tabular text-xs text-[#595651]">
                    {rating} / 5
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5">
              <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                Headline
              </label>
              <input
                required
                minLength={2}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Heavyweight drape and sharp collar"
                className="mt-1.5 h-10 w-full border-b border-[#111111]/30 bg-transparent text-sm outline-none focus:border-[#111111]"
              />
            </div>

            <div className="mt-5">
              <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                Review Details (min 10 characters)
              </label>
              <textarea
                required
                minLength={10}
                maxLength={1500}
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share notes on fit, fabric weight, construction, and finish…"
                className="mt-1.5 w-full border border-[#111111]/20 bg-[#F2F0EB] p-3 text-sm outline-none focus:border-[#111111]"
              />
            </div>

            <div className="mt-6 flex items-center justify-between gap-4">
              <p className="text-[11px] text-[#595651]">
                Reviews enter moderation before appearing publicly.
              </p>
              <button
                type="submit"
                disabled={busy}
                className="h-10 bg-[#111111] px-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] disabled:opacity-50"
              >
                {busy ? 'Submitting…' : editingReview ? 'Update Review' : 'Submit Review'}
              </button>
            </div>
          </form>
        )}

        {/* Current User's Own Submissions on this Product */}
        {myReviews.length > 0 && (
          <div className="mt-8 space-y-3">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
              Your Submitted Reviews ({myReviews.length})
            </p>
            {myReviews.map((rev) => (
              <div
                key={rev.id}
                className="border border-[#111111]/18 bg-[#EAE6DE]/70 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rev.rating
                                ? 'fill-[#111111] text-[#111111]'
                                : 'text-[#111111]/20'
                            }`}
                          />
                        ))}
                      </span>
                      <span className="border border-[#111111]/25 px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium uppercase text-[#111111]">
                        {rev.status}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-[#4B4742]">
                        Order {rev.orderRef}
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-semibold text-[#111111]">{rev.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#2F2D29]">{rev.body}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReview(rev);
                        setRating(rev.rating);
                        setTitle(rev.title);
                        setBody(rev.body);
                        setShowForm(true);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 border border-[#111111]/28 px-3.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(rev.id)}
                      className="inline-flex h-9 items-center gap-1.5 border border-[#7A2E2A]/40 px-3.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#7A2E2A] hover:bg-[#7A2E2A] hover:text-[#F2F0EB]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Public Approved Reviews */}
        <div className="mt-10">
          {loading ? (
            <p className="py-10 text-xs uppercase tracking-[0.16em] text-[#595651]">
              Loading reviews…
            </p>
          ) : visibleReviews.length === 0 ? (
            <div className="border-t border-b border-[#111111]/12 py-12 text-center">
              <p className="text-sm text-[#595651]">
                {ratingFilter === 'all'
                  ? 'No approved reviews yet for this garment.'
                  : `No approved ${ratingFilter}-star reviews match this filter.`}
              </p>
              {!user && (
                <p className="mt-2 text-xs text-[#595651]">
                  Sign in with a verified email after purchasing to submit a verified review.
                </p>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[#111111]/12 border-t border-b border-[#111111]/12">
              {visibleReviews.map((rev) => (
                <article key={rev.id} className="py-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rev.rating
                                ? 'fill-[#111111] text-[#111111]'
                                : 'text-[#111111]/20'
                            }`}
                          />
                        ))}
                      </span>
                      <span className="text-xs font-semibold text-[#111111]">
                        {rev.authorName}
                      </span>
                      {rev.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#1F5A34]">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Verified Purchase</span>
                        </span>
                      )}
                    </div>
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#595651]">
                      {rev.createdAt}
                    </span>
                  </div>
                  <h4 className="mt-3 text-base font-semibold text-[#111111]">{rev.title}</h4>
                  <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#3B3935]">
                    {rev.body}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

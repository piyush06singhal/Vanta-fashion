import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Edit3, Star, Trash2 } from 'lucide-react';
import { ProductReview } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { deleteReview, fetchCustomerReviews, updateOwnReview } from '../../lib/growthStore';

export function MyReviewsSection() {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ProductReview | null>(null);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await fetchCustomerReviews(user.uid);
      setReviews(list);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setMessage(null);
    try {
      await updateOwnReview({ reviewId: editing.id, rating, title, body });
      setEditing(null);
      setMessage('Review updated and queued for moderation.');
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to update review.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await deleteReview(id, false);
      setMessage('Review deleted.');
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#111111]/14 pb-5">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
          Verified Feedback
        </p>
        <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
          My Reviews
        </h2>
      </div>

      {message && (
        <div className="border border-[#111111]/20 bg-[#EAE6DE] px-4 py-3 text-xs text-[#111111]">
          {message}
        </div>
      )}

      {editing && (
        <form
          onSubmit={(e) => void handleSaveEdit(e)}
          className="space-y-4 border border-[#111111]/20 bg-[#EAE6DE] p-5 text-xs"
        >
          <p className="font-display text-2xl font-bold uppercase leading-none">
            Edit Review — {editing.productName}
          </p>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <button key={s} type="button" onClick={() => setRating(s)} className="p-0.5">
                <Star
                  className={`h-4 w-4 ${s <= rating ? 'fill-[#111111] text-[#111111]' : 'text-[#111111]/25'}`}
                />
              </button>
            ))}
          </div>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 w-full border border-[#111111]/25 bg-[#F2F0EB] px-3 outline-none"
          />
          <textarea
            required
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full border border-[#111111]/25 bg-[#F2F0EB] p-3 outline-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="h-9 bg-[#111111] px-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB]"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="h-9 border border-[#111111]/25 px-4 text-[10px] uppercase tracking-[0.16em]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-xs uppercase tracking-[0.16em] text-[#595651]">Loading reviews…</p>
      ) : reviews.length === 0 ? (
        <div className="border-t border-b border-[#111111]/12 py-12 text-sm text-[#595651]">
          You have not submitted any product reviews yet. Open any garment from a completed order to share feedback.
        </div>
      ) : (
        <div className="divide-y divide-[#111111]/12 border-t border-b border-[#111111]/12">
          {reviews.map((rev) => (
            <div key={rev.id} className="py-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular text-[10px] font-semibold uppercase text-[#111111]">
                      {rev.productName}
                    </span>
                    <span className="border border-[#111111]/25 px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium uppercase text-[#111111]">
                      {rev.status}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#4B4742]">
                      {rev.orderRef}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${s <= rev.rating ? 'fill-[#111111] text-[#111111]' : 'text-[#111111]/20'}`}
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#111111]">{rev.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#2F2D29]">{rev.body}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(rev);
                      setRating(rev.rating);
                      setTitle(rev.title);
                      setBody(rev.body);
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
    </div>
  );
}

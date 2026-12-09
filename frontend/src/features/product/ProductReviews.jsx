import { memo, useMemo, useState } from "react";
import { Plus, Send, BadgeCheck, Star } from "lucide-react";
import toast from "react-hot-toast";
import { useSite } from "../../site/context";
import { assetUrl } from "../../config";
import { useSubmitReviewMutation } from "../../api/catalogApi";
import { useRequireSignIn } from "../../hooks/useSignedIn";
import Stars from "../../components/ui/Stars";

const EMPTY_FORM = { rating: 5, comment: "", media: [] };

function RatingSummary({ product }) {
  const stats = useMemo(() => {
    const reviews = product.reviews || [];
    return [5, 4, 3, 2, 1].map((stars) => {
      const count = reviews.filter((r) => r.rating === stars).length;
      return { stars, percent: reviews.length ? (count / reviews.length) * 100 : 0 };
    });
  }, [product.reviews]);

  return (
    <div className="bg-white rounded-3xl border border-gray-100 p-8 shadow-sm">
      <div className="flex items-center gap-4 mb-6">
        <span className="text-5xl font-black text-gray-900">{(product.rating || 0).toFixed(1)}</span>
        <div>
          <Stars value={product.rating} />
          <p className="text-xs font-bold text-gray-400 mt-1 uppercase tracking-wider">{product.numReviews || 0} Total Reviews</p>
        </div>
      </div>
      <div className="space-y-3">
        {stats.map((s) => (
          <div key={s.stars} className="flex items-center gap-4 text-sm font-medium">
            <span className="w-12 text-gray-600 font-bold">{s.stars} Star</span>
            <div className="flex-1 h-3 bg-gray-50 rounded-full overflow-hidden border border-gray-100">
              <div className="h-full bg-secondary-500 transition-all duration-1000" style={{ width: `${s.percent}%` }} />
            </div>
            <span className="w-8 text-right text-gray-400 font-bold">{Math.round(s.percent)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReviewForm({ productId }) {
  const site = useSite();
  const requireSignIn = useRequireSignIn();
  const [submitReview, { isLoading }] = useSubmitReviewMutation();
  const [form, setForm] = useState(EMPTY_FORM);
  const [mediaInput, setMediaInput] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!requireSignIn("Please log in to review")) return;
    try {
      await submitReview({ id: productId, review: form }).unwrap();
      toast.success("Review submitted!");
      setForm(EMPTY_FORM);
    } catch (err) {
      toast.error(err.message || "Could not submit your review");
    }
  };

  const addMedia = () => {
    if (!mediaInput) return;
    setForm((f) => ({ ...f, media: [...f.media, mediaInput] }));
    setMediaInput("");
  };

  return (
    <div className="bg-primary-900 rounded-3xl p-8 text-white shadow-xl shadow-primary-200">
      <h3 className="text-xl font-bold mb-1">Customer Feedback</h3>
      <p className="text-primary-200 text-xs mb-6">Share photos and your thoughts on this product</p>
      <form onSubmit={onSubmit} className="space-y-4">
        <fieldset>
          <legend className="block text-[9px] font-bold uppercase tracking-widest text-primary-300 mb-2">Stars</legend>
          <div className="flex gap-2" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((s) => (
              <button key={s} type="button" role="radio" aria-checked={form.rating === s} aria-label={`${s} star${s > 1 ? "s" : ""}`}
                onClick={() => setForm((f) => ({ ...f, rating: s }))}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${form.rating >= s ? "bg-secondary-500 text-white" : "bg-white/10 text-white/40 hover:bg-white/20"}`}>
                <Star className={`h-5 w-5 ${form.rating >= s ? "fill-white" : ""}`} />
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="review-comment" className="block text-[9px] font-bold uppercase tracking-widest text-primary-300 mb-2">Comment</label>
          <textarea id="review-comment" placeholder={site.copy.reviewPlaceholder || "What did you think of this product?"} rows={3} required
            value={form.comment} onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))}
            className="w-full bg-white/10 border border-white/20 rounded-2xl p-4 text-sm focus:bg-white focus:text-gray-900 focus:outline-none placeholder:text-primary-400 transition-all resize-none" />
        </div>
        <div>
          <label htmlFor="review-media" className="block text-[9px] font-bold uppercase tracking-widest text-primary-300 mb-2">Add Media URL</label>
          <div className="flex gap-2">
            <input id="review-media" placeholder="Image/Video Link" value={mediaInput} onChange={(e) => setMediaInput(e.target.value)}
              className="flex-1 bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-xs focus:bg-white/20 outline-none" />
            <button type="button" onClick={addMedia} aria-label="Add media link" className="p-2 bg-white/20 rounded-xl hover:bg-white/30"><Plus className="h-4 w-4" /></button>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {form.media.map((m, i) => (
              <div key={m} className="relative w-12 h-12 rounded-lg overflow-hidden border border-white/20 bg-white/5">
                <img loading="lazy" decoding="async" src={m} alt={`Attachment ${i + 1}`} className="w-full h-full object-cover" />
                <button type="button" aria-label="Remove attachment" onClick={() => setForm((f) => ({ ...f, media: f.media.filter((x) => x !== m) }))}
                  className="absolute -top-1 -right-1 bg-red-500 rounded-full w-4 h-4 flex items-center justify-center text-[8px]">×</button>
              </div>
            ))}
          </div>
        </div>
        <button type="submit" disabled={isLoading} className="w-full py-3.5 bg-white text-primary-900 font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-secondary-500 hover:text-white transition-all shadow-lg active:scale-95">
          {isLoading ? "Submitting..." : <><Send className="h-4 w-4" /> Submit Review</>}
        </button>
      </form>
    </div>
  );
}

const ReviewItem = memo(function ReviewItem({ review, locale }) {
  return (
    <div className="bg-white rounded-3xl border border-gray-100 p-8 shadow-sm hover:shadow-md transition-all">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-primary-50 flex items-center justify-center text-primary-700 font-bold overflow-hidden ring-2 ring-primary-50">
            {review.user?.profilePicture
              ? <img loading="lazy" decoding="async" src={assetUrl(review.user.profilePicture)} alt="" className="w-full h-full object-cover" />
              : review.user?.name?.[0]?.toUpperCase() || "U"}
          </div>
          <div>
            <p className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              {review.user?.name || "Anonymous"}
              {review.isVerifiedPurchase && <BadgeCheck className="h-4 w-4 text-blue-500 fill-blue-50" aria-hidden="true" />}
            </p>
            <div className="flex items-center gap-2">
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                {new Date(review.createdAt).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })}
              </p>
              {review.isVerifiedPurchase && <span className="text-[9px] font-black text-blue-600 uppercase tracking-tighter">Verified Purchase</span>}
            </div>
          </div>
        </div>
        <Stars value={review.rating} className="h-3.5 w-3.5" />
      </div>
      <p className="text-gray-600 text-base leading-relaxed mb-6 italic">&ldquo;{review.comment}&rdquo;</p>
      {review.media?.length > 0 && (
        <div className="flex flex-wrap gap-3 mt-4">
          {review.media.map((m, idx) => (
            <a key={m} href={m} target="_blank" rel="noopener noreferrer" className="group relative w-24 h-24 rounded-2xl overflow-hidden border border-gray-100 shadow-sm transition-transform hover:scale-110 cursor-zoom-in">
              <img loading="lazy" decoding="async" src={m} alt={`Customer photo ${idx + 1}`} className="w-full h-full object-cover" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
});

/** Rating summary, the review form and the list of reviews. */
export default function ProductReviews({ product }) {
  const { currency } = useSite();
  const reviews = product.reviews || [];
  return (
    <div className="grid lg:grid-cols-3 gap-12 mb-16">
      <div className="lg:col-span-1 space-y-8">
        <h2 className="text-2xl font-display font-bold text-gray-900">Customer Reviews</h2>
        <RatingSummary product={product} />
        <ReviewForm productId={product._id} />
      </div>
      <div className="lg:col-span-2 space-y-6">
        <h2 className="text-2xl font-display font-bold text-gray-900">What customers say</h2>
        {reviews.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center text-gray-400 italic">No reviews yet. Be the first to share your experience!</div>
        ) : (
          <div className="space-y-6">
            {reviews.map((review) => <ReviewItem key={review._id || review.createdAt} review={review} locale={currency.locale} />)}
          </div>
        )}
      </div>
    </div>
  );
}

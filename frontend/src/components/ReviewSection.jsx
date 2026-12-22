import { useCallback, useEffect, useState } from 'react';
import { FiStar } from 'react-icons/fi';
import { reviewService } from '../api/reviewService';
import ReviewForm from './ReviewForm';
import ReviewList from './ReviewList';
import { Skeleton } from './ui';

const Stars = ({ value, size = 'h-4 w-4' }) => (
  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
    {Array.from({ length: 5 }).map((_, index) => (
      <FiStar
        key={index}
        className={`${size} ${index < Math.round(value) ? 'fill-accent text-accent' : 'fill-none text-line'}`}
      />
    ))}
  </span>
);

const ReviewSection = ({ productId }) => {
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [reviewsData, summaryData] = await Promise.all([
        reviewService.getProductReviews(productId),
        reviewService.getReviewSummary(productId),
      ]);
      setReviews(Array.isArray(reviewsData) ? reviewsData : []);
      setSummary(summaryData || null);
    } catch (err) {
      setError(err?.message || 'Reviews could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  if (loading) {
    return (
      <div>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-5 h-24 w-full rounded-2xl" />
        <Skeleton className="mt-4 h-16 w-full rounded-2xl" />
      </div>
    );
  }

  const average = Number(summary?.averageRating) || 0;
  const totalReviews = Number(summary?.totalReviews) || 0;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">Reviews</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">What people say</h2>
        </div>
        {totalReviews > 0 && (
          <div className="flex items-center gap-2">
            <Stars value={average} />
            <span className="text-[12px] text-muted">
              {average.toFixed(1)} · {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
            </span>
          </div>
        )}
      </div>

      {totalReviews > 0 && summary?.ratingDistribution && (
        <div className="mt-6 grid gap-6 rounded-2xl border border-line bg-surface p-6 sm:grid-cols-[auto_1fr] sm:gap-10">
          <div className="text-center sm:text-left">
            <p className="text-4xl font-semibold tabular-nums text-ink">{average.toFixed(1)}</p>
            <div className="mt-1 flex justify-center sm:justify-start">
              <Stars value={average} />
            </div>
            <p className="mt-1 text-[11px] text-muted">
              {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
            </p>
          </div>

          <div className="space-y-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = summary.ratingDistribution?.[star] || 0;
              const percent = Math.round((count / Math.max(totalReviews, 1)) * 100);

              return (
                <div key={star} className="flex items-center gap-3 text-[11px] text-muted">
                  <span className="w-3 tabular-nums">{star}</span>
                  <FiStar aria-hidden="true" className="h-3 w-3 fill-accent text-accent" />
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.08]">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
                  </span>
                  <span className="w-6 text-right tabular-nums">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <h3 className="text-sm font-semibold text-ink">Recent reviews</h3>
          <div className="mt-4">
            {error ? (
              <p className="rounded-xl border border-line p-4 text-[13px] text-muted">{error}</p>
            ) : (
              <ReviewList reviews={reviews} />
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5">
          <ReviewForm productId={productId} onReviewAdded={fetchReviews} />
        </div>
      </div>
    </div>
  );
};

export default ReviewSection;

import { FiStar } from 'react-icons/fi';
import { format } from 'date-fns';

const ReviewList = ({ reviews }) => {
  if (!Array.isArray(reviews) || reviews.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line p-6 text-center text-[13px] text-muted">
        No reviews yet — be the first to write one.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-line">
      {reviews.map((review) => (
        <li key={review.id} className="py-5 first:pt-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-semibold text-ink">{review.userName || 'Almora customer'}</p>
              <span className="mt-1 inline-flex items-center gap-0.5" aria-label={`${review.rating} out of 5`}>
                {Array.from({ length: 5 }).map((_, index) => (
                  <FiStar
                    key={index}
                    aria-hidden="true"
                    className={`h-3 w-3 ${index < review.rating ? 'fill-accent text-accent' : 'fill-none text-line'}`}
                  />
                ))}
              </span>
            </div>
            <time className="text-[11px] text-muted" dateTime={review.createdAt}>
              {review.createdAt ? format(new Date(review.createdAt), 'd MMM yyyy') : ''}
            </time>
          </div>

          {review.comment && (
            <p className="mt-2 text-[13px] leading-relaxed text-muted">{review.comment}</p>
          )}
        </li>
      ))}
    </ul>
  );
};

export default ReviewList;

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiStar } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { reviewService } from '../api/reviewService';
import { Button } from './ui';

const ReviewForm = ({ productId, onReviewAdded }) => {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!user) {
    return (
      <div>
        <h3 className="text-sm font-semibold text-ink">Write a review</h3>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          Sign in to leave a rating and tell other customers how the piece fits.
        </p>
        <Button to="/login" variant="outline" size="sm" className="mt-4 w-full">
          Sign in to review
        </Button>
      </div>
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (rating === 0) {
      toast.error('Choose a rating first');
      return;
    }

    setSubmitting(true);
    try {
      await reviewService.addReview({
        productId,
        userId: user.id,
        rating,
        comment: comment.trim(),
      });
      toast.success('Thanks — your review is live');
      setRating(0);
      setComment('');
      onReviewAdded?.();
    } catch (error) {
      toast.error(error?.message || 'Could not submit the review');
    } finally {
      setSubmitting(false);
    }
  };

  const shown = hoverRating || rating;

  return (
    <form onSubmit={handleSubmit}>
      <h3 className="text-sm font-semibold text-ink">Write a review</h3>

      <fieldset className="mt-3">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Rating</legend>
        <div className="mt-2 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              onMouseEnter={() => setHoverRating(star)}
              onMouseLeave={() => setHoverRating(0)}
              aria-label={`${star} star${star === 1 ? '' : 's'}`}
              aria-pressed={rating === star}
              className="grid h-9 w-9 place-items-center rounded-lg transition hover:bg-ink/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <FiStar
                aria-hidden="true"
                className={`h-5 w-5 ${star <= shown ? 'fill-accent text-accent' : 'fill-none text-line'}`}
              />
            </button>
          ))}
        </div>
      </fieldset>

      <label htmlFor="review-comment" className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
        Your review
      </label>
      <textarea
        id="review-comment"
        rows={4}
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        placeholder="How does it fit? How does the fabric feel?"
        className="mt-2 w-full resize-none rounded-xl border border-line bg-canvas p-3 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-accent focus:ring-4 focus:ring-accent/15"
      />

      <Button type="submit" className="mt-4 w-full" loading={submitting}>
        Submit review
      </Button>

      <p className="mt-3 text-[11px] text-muted">
        Posting as {user.name || user.email}. See our{' '}
        <Link to="/contact-us" className="underline decoration-line underline-offset-2 hover:text-ink">
          contact page
        </Link>{' '}
        for help with an order.
      </p>
    </form>
  );
};

export default ReviewForm;

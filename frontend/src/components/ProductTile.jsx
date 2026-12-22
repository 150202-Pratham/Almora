import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiStar } from 'react-icons/fi';
import { Badge } from './ui';
import { cn } from '../lib/cn';

export const formatPrice = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

/**
 * Image-first product tile used by the home rails and grid.
 * Colours come from the API; nothing is mocked.
 */
const ProductTile = ({ product, className }) => {
  const rating = Number(product.averageRating) || 0;
  const reviewCount = Number(product.reviewCount) || 0;
  const soldOut = typeof product.stock === 'number' && product.stock <= 0;
  const image = product.imageUrls?.[0];
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(image) && !imageFailed;

  return (
    <Link to={`/products/${product.id}`} className={cn('group block', className)}>
      <div className="relative overflow-hidden rounded-2xl bg-surface-alt">
        <div className="aspect-portrait">
          {showImage ? (
            <img
              src={image}
              alt={product.name}
              loading="lazy"
              decoding="async"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-ink/[0.03] ring-1 ring-inset ring-line/70"
              role="img"
              aria-label={`${product.name} — image unavailable`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-brand text-muted/70">
                Almora
              </span>
              {product.subCategory && (
                <span className="text-[10px] text-muted/60">{product.subCategory}</span>
              )}
            </div>
          )}
        </div>

        {soldOut && (
          <Badge className="absolute left-3 top-3 bg-surface/90 text-ink backdrop-blur">Sold out</Badge>
        )}

        {rating > 0 && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2 py-1 text-[10px] font-semibold text-ink backdrop-blur">
            <FiStar aria-hidden="true" className="h-3 w-3 fill-accent text-accent" />
            {rating.toFixed(1)}
          </span>
        )}
      </div>

      <div className="mt-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
          {product.brand || product.subCategory}
        </p>
        <h3 className="mt-1 truncate text-sm font-medium text-ink transition-colors group-hover:text-accent">
          {product.name}
        </h3>
        <div className="mt-1.5 flex items-baseline justify-between gap-3">
          <p className="text-sm font-semibold text-ink">{formatPrice(product.price)}</p>
          <p className="text-[11px] text-muted">
            {reviewCount > 0 ? `${reviewCount} review${reviewCount === 1 ? '' : 's'}` : 'New'}
          </p>
        </div>
      </div>
    </Link>
  );
};

export default ProductTile;

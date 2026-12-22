import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCheck,
  FiChevronRight,
  FiMinus,
  FiPlus,
  FiRefreshCw,
  FiShield,
  FiStar,
  FiTruck,
} from 'react-icons/fi';
import productService from '../api/productService';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import ReviewSection from '../components/ReviewSection';
import { Button, Skeleton } from '../components/ui';
import { cn } from '../lib/cn';

const formatPrice = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

const Stars = ({ value }) => (
  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
    {Array.from({ length: 5 }).map((_, index) => (
      <FiStar
        key={index}
        className={cn('h-3.5 w-3.5', index < Math.round(value) ? 'fill-accent text-accent' : 'fill-none text-line')}
      />
    ))}
  </span>
);

const ImagePlaceholder = () => (
  <div className="flex h-full w-full items-center justify-center bg-ink/[0.03] ring-1 ring-inset ring-line/70">
    <span className="text-[10px] font-semibold uppercase tracking-brand text-muted/70">Almora</span>
  </div>
);

const ProductDetails = ({ showToast }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [failedImages, setFailedImages] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState('');
  const [sizeError, setSizeError] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    try {
      const data = await productService.getProductById(id);
      setProduct(data);
      setActiveImage(0);
      setSelectedSize('');
      setQuantity(1);
      setSizeError(false);
      setFailedImages({});
    } catch (err) {
      setLoadError(err?.message || 'This piece could not be loaded.');
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const images = product?.imageUrls || [];
  const rating = Number(product?.averageRating) || 0;
  const reviewCount = Number(product?.reviewCount) || 0;
  const stock = Number(product?.stock) || 0;
  const soldOut = stock <= 0;
  const hasSizes = Array.isArray(product?.sizes) && product.sizes.length > 0;

  const handleAddToCart = async ({ redirectToCart = false } = {}) => {
    if (!isAuthenticated) {
      showToast && showToast('Sign in to add pieces to your cart', 'warning');
      navigate(`/login?redirect=${encodeURIComponent(`/products/${id}`)}`);
      return;
    }

    if (!product?.id) return;

    if (hasSizes && !selectedSize) {
      setSizeError(true);
      showToast && showToast('Please select a size', 'warning');
      return;
    }

    setAddingToCart(true);
    try {
      const result = await addToCart(product.id, quantity, selectedSize);
      if (result.success) {
        showToast && showToast('Added to your cart', 'success');
        if (redirectToCart) navigate('/cart');
      } else {
        showToast && showToast(result.error || 'Could not add this piece to your cart', 'error');
      }
    } catch (err) {
      showToast && showToast(err.message || 'Could not add this piece to your cart', 'error');
    } finally {
      setAddingToCart(false);
    }
  };

  if (loading) {
    return (
      <div className="shell py-10 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-2">
          <Skeleton className="aspect-editorial w-full rounded-3xl" />
          <div>
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-4 h-8 w-3/4" />
            <Skeleton className="mt-4 h-4 w-32" />
            <Skeleton className="mt-8 h-12 w-full rounded-xl" />
            <Skeleton className="mt-6 h-24 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !product) {
    return (
      <div className="shell py-20 text-center">
        <p className="text-lg font-semibold text-ink">This piece isn’t available right now.</p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{loadError}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={loadProduct} variant="outline">
            <FiRefreshCw aria-hidden="true" /> Try again
          </Button>
          <Button to="/products">Back to the collection</Button>
        </div>
      </div>
    );
  }

  const currentImage = images[activeImage];
  const imageFailed = failedImages[activeImage];

  return (
    <div className="shell py-8 lg:py-12">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
        <Link to="/products" className="transition-colors hover:text-ink">
          Collection
        </Link>
        <FiChevronRight aria-hidden="true" className="h-3 w-3" />
        {product.category && (
          <>
            <Link
              to={`/products?category=${product.category}`}
              className="transition-colors hover:text-ink"
            >
              {product.category === 'WOMEN' ? 'Women' : 'Men'}
            </Link>
            <FiChevronRight aria-hidden="true" className="h-3 w-3" />
          </>
        )}
        <span className="truncate text-ink">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div>
          <div className="aspect-editorial overflow-hidden rounded-3xl bg-surface-alt">
            {currentImage && !imageFailed ? (
              <img
                src={currentImage}
                alt={product.name}
                onError={() => setFailedImages((state) => ({ ...state, [activeImage]: true }))}
                className="h-full w-full object-cover"
              />
            ) : (
              <ImagePlaceholder />
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-3">
              {images.map((url, index) => (
                <button
                  key={`${url}-${index}`}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  aria-label={`View image ${index + 1}`}
                  aria-current={index === activeImage}
                  className={cn(
                    'aspect-square overflow-hidden rounded-xl border-2 bg-surface-alt transition',
                    index === activeImage ? 'border-ink' : 'border-transparent hover:border-line'
                  )}
                >
                  {failedImages[index] ? (
                    <span className="block h-full w-full bg-surface-alt" />
                  ) : (
                    <img
                      src={url}
                      alt=""
                      loading="lazy"
                      onError={() => setFailedImages((state) => ({ ...state, [index]: true }))}
                      className="h-full w-full object-cover"
                    />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:pt-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            {product.brand || product.subCategory || 'Almora'}
          </p>
          <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
            {product.name}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Stars value={rating} />
            <span className="text-[12px] text-muted">
              {rating > 0 ? rating.toFixed(1) : 'Not rated yet'}
              {reviewCount > 0 && ` · ${reviewCount} review${reviewCount === 1 ? '' : 's'}`}
            </span>
          </div>

          <div className="mt-6 flex items-baseline gap-3">
            <p className="text-2xl font-semibold text-ink">{formatPrice(product.price)}</p>
            <p className="text-[12px] text-muted">Inclusive of all taxes</p>
          </div>

          <p
            className={cn(
              'mt-3 text-[12px] font-semibold',
              soldOut ? 'text-muted' : 'text-accent'
            )}
          >
            {soldOut ? 'Currently sold out' : `${stock} in stock`}
          </p>

          {hasSizes && (
            <div className="mt-7">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Size</h2>
                {sizeError && !selectedSize && (
                  <span role="alert" className="text-[11px] font-medium text-danger">
                    Select a size to continue
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setSelectedSize(size);
                      setSizeError(false);
                    }}
                    aria-pressed={selectedSize === size}
                    className={cn(
                      'h-11 min-w-[48px] rounded-xl border px-4 text-[13px] font-semibold transition',
                      selectedSize === size
                        ? 'border-ink bg-ink text-canvas'
                        : 'border-line text-ink hover:border-ink/40'
                    )}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-7">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Quantity</h2>
            <div className="mt-3 inline-flex items-center rounded-xl border border-line">
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
                className="grid h-11 w-11 place-items-center text-ink transition hover:bg-ink/[0.05] disabled:opacity-35"
              >
                <FiMinus aria-hidden="true" className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold tabular-nums text-ink">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.min(Math.max(stock, 1), value + 1))}
                disabled={quantity >= stock}
                aria-label="Increase quantity"
                className="grid h-11 w-11 place-items-center text-ink transition hover:bg-ink/[0.05] disabled:opacity-35"
              >
                <FiPlus aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              className="flex-1"
              onClick={() => handleAddToCart()}
              disabled={soldOut}
              loading={addingToCart}
            >
              {soldOut ? 'Sold out' : 'Add to cart'}
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="flex-1"
              onClick={() => handleAddToCart({ redirectToCart: true })}
              disabled={soldOut}
            >
              Buy now
            </Button>
          </div>

          <ul className="mt-8 grid gap-3 border-t border-line pt-6 text-[13px] text-muted sm:grid-cols-2">
            <li className="flex items-center gap-2">
              <FiTruck aria-hidden="true" className="h-4 w-4 text-accent" /> Free shipping over ₹999
            </li>
            <li className="flex items-center gap-2">
              <FiShield aria-hidden="true" className="h-4 w-4 text-accent" /> Secure checkout
            </li>
            <li className="flex items-center gap-2">
              <FiCheck aria-hidden="true" className="h-4 w-4 text-accent" /> Small-batch production
            </li>
            <li className="flex items-center gap-2">
              <FiRefreshCw aria-hidden="true" className="h-4 w-4 text-accent" /> Tracking in your account
            </li>
          </ul>

          {product.description && (
            <details className="group mt-6 border-t border-line pt-5">
              <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-semibold text-ink">
                About this piece
                <FiPlus aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-45" />
              </summary>
              <p className="mt-3 text-[13px] leading-relaxed text-muted">{product.description}</p>
              <dl className="mt-4 grid gap-2 text-[12px]">
                {[
                  ['Colour', product.color],
                  ['Category', product.category === 'WOMEN' ? 'Women' : product.category === 'MEN' ? 'Men' : ''],
                  ['Type', product.subCategory],
                  ['Brand', product.brand],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4 border-b border-line/70 pb-2">
                      <dt className="text-muted">{label}</dt>
                      <dd className="text-ink">{value}</dd>
                    </div>
                  ))}
              </dl>
            </details>
          )}

          <Link
            to="/products"
            className="mt-8 inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink transition-colors hover:text-accent"
          >
            <FiArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to the collection
          </Link>
        </div>
      </div>

      <section className="mt-16 border-t border-line pt-12">
        <ReviewSection productId={product.id} />
      </section>
    </div>
  );
};

export default ProductDetails;

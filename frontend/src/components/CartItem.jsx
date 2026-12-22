import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMinus, FiPlus, FiTrash2 } from 'react-icons/fi';
import { useCart } from '../hooks/useCart';

const formatPrice = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

const CartItem = ({ item, showToast }) => {
  const { updateCartItem, removeFromCart } = useCart();
  const [busy, setBusy] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  if (!item) return null;

  const changeQuantity = async (quantity) => {
    if (quantity < 1 || busy) return;

    setBusy(true);
    const result = await updateCartItem(item.productId, quantity);
    setBusy(false);

    if (!result.success) {
      showToast && showToast(result.error || 'Could not update the quantity', 'error');
    }
  };

  const remove = async () => {
    if (busy) return;

    setBusy(true);
    try {
      const result = await removeFromCart(item.productId);
      if (result.success) {
        showToast && showToast('Removed from your cart', 'success');
      } else {
        showToast && showToast(result.error || 'Could not remove this piece', 'error');
      }
    } catch (error) {
      showToast && showToast(error.message || 'Could not remove this piece', 'error');
    } finally {
      setBusy(false);
    }
  };

  const lineTotal = item.subtotal ?? (item.price || 0) * (item.quantity || 1);

  return (
    <article className="flex gap-4 border-b border-line py-5 first:pt-0 last:border-b-0">
      <Link
        to={`/products/${item.productId}`}
        className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-surface-alt sm:h-28 sm:w-24"
      >
        {item.productImage && !imageFailed ? (
          <img
            src={item.productImage}
            alt={item.productName}
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-[9px] font-semibold uppercase tracking-brand text-muted/60">
            Almora
          </span>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {item.productBrand && (
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                {item.productBrand}
              </p>
            )}
            <Link
              to={`/products/${item.productId}`}
              className="mt-0.5 block truncate text-sm font-medium text-ink transition-colors hover:text-accent"
            >
              {item.productName}
            </Link>
            {item.size && <p className="mt-1 text-[12px] text-muted">Size {item.size}</p>}
          </div>

          <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">{formatPrice(lineTotal)}</p>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="inline-flex items-center rounded-lg border border-line">
            <button
              type="button"
              onClick={() => changeQuantity(item.quantity - 1)}
              disabled={busy || item.quantity <= 1}
              aria-label={`Decrease quantity of ${item.productName}`}
              className="grid h-9 w-9 place-items-center text-ink transition hover:bg-ink/[0.05] disabled:opacity-35"
            >
              <FiMinus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
            <span className="w-8 text-center text-[13px] font-semibold tabular-nums text-ink">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={() => changeQuantity(item.quantity + 1)}
              disabled={busy}
              aria-label={`Increase quantity of ${item.productName}`}
              className="grid h-9 w-9 place-items-center text-ink transition hover:bg-ink/[0.05] disabled:opacity-35"
            >
              <FiPlus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-danger disabled:opacity-40"
          >
            <FiTrash2 aria-hidden="true" className="h-3.5 w-3.5" /> Remove
          </button>
        </div>
      </div>
    </article>
  );
};

export default CartItem;

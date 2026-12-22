import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowRight, FiShoppingBag, FiTrash2 } from 'react-icons/fi';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import CartItem from '../components/CartItem';
import { Button, Skeleton } from '../components/ui';

const formatPrice = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

const Cart = ({ showToast }) => {
  const { cart, loading, cartTotal, clearCart } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="shell py-20">
        <div className="mx-auto max-w-md rounded-3xl border border-line bg-surface p-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-accent/10 text-accent">
            <FiShoppingBag aria-hidden="true" className="h-5 w-5" />
          </span>
          <h1 className="mt-5 text-xl font-semibold text-ink">Your cart is waiting</h1>
          <p className="mt-2 text-sm text-muted">Sign in to see the pieces you’ve saved.</p>
          <Button
            className="mt-6 w-full"
            onClick={() => navigate('/login?redirect=%2Fcart')}
          >
            Sign in <FiArrowRight aria-hidden="true" />
          </Button>
          <Button to="/products" variant="ghost" className="mt-2 w-full">
            Browse the collection
          </Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="shell py-10 lg:py-14">
        <Skeleton className="h-8 w-40" />
        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex gap-4">
                <Skeleton className="h-24 w-20 rounded-xl" />
                <div className="flex-1">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="mt-2 h-4 w-1/2" />
                  <Skeleton className="mt-4 h-9 w-28 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const items = cart?.items || [];

  const handleClearCart = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }

    setClearing(true);
    const result = await clearCart();
    setClearing(false);
    setConfirmClear(false);

    if (result.success) {
      showToast && showToast('Cart cleared', 'success');
    } else {
      showToast && showToast(result.error || 'Could not clear the cart', 'error');
    }
  };

  if (items.length === 0) {
    return (
      <div className="shell py-20">
        <div className="mx-auto max-w-md rounded-3xl border border-dashed border-line p-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-ink/[0.05] text-muted">
            <FiShoppingBag aria-hidden="true" className="h-5 w-5" />
          </span>
          <h1 className="mt-5 text-xl font-semibold text-ink">Your cart is empty</h1>
          <p className="mt-2 text-sm text-muted">
            Nothing saved yet — the new season is a good place to start.
          </p>
          <Button to="/products" className="mt-6 w-full">
            Shop the collection <FiArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    );
  }

  const subtotal = cart.subtotal ?? cartTotal ?? 0;
  const tax = cart.tax || 0;
  const discount = cart.discount || 0;
  const total = cart.total ?? cartTotal ?? 0;

  return (
    <div className="shell py-10 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">Checkout</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Your cart</h1>
          <p className="mt-1 text-sm text-muted">
            {items.length} {items.length === 1 ? 'piece' : 'pieces'} reserved for you
          </p>
        </div>

        <button
          type="button"
          onClick={handleClearCart}
          disabled={clearing}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-danger disabled:opacity-40"
        >
          <FiTrash2 aria-hidden="true" className="h-3.5 w-3.5" />
          {confirmClear ? 'Tap again to confirm' : 'Clear cart'}
        </button>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
        <div>
          {items.map((item) => (
            <CartItem key={item.id} item={item} showToast={showToast} />
          ))}

          <Button to="/products" variant="ghost" size="sm" className="mt-6 -ml-2">
            Continue shopping
          </Button>
        </div>

        <aside>
          <div className="sticky top-28 rounded-2xl border border-line bg-surface p-6">
            <h2 className="text-sm font-semibold text-ink">Order summary</h2>

            <dl className="mt-5 space-y-3 text-[13px]">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-medium tabular-nums text-ink">{formatPrice(subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Shipping</dt>
                <dd className="font-medium text-accent">Free</dd>
              </div>
              {discount > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Discount</dt>
                  <dd className="font-medium tabular-nums text-accent">−{formatPrice(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Tax</dt>
                <dd className="font-medium tabular-nums text-ink">{formatPrice(tax)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-3 text-base">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-semibold tabular-nums text-ink">{formatPrice(total)}</dd>
              </div>
            </dl>

            <Button
              size="lg"
              className="mt-6 w-full"
              onClick={() => navigate('/checkout')}
            >
              Proceed to checkout <FiArrowRight aria-hidden="true" />
            </Button>

            <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
              Free shipping on every order over ₹999. Taxes included.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Cart;

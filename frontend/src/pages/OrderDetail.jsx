import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCheck,
  FiCreditCard,
  FiMapPin,
  FiPackage,
  FiRefreshCw,
} from 'react-icons/fi';
import orderService from '../api/orderService';
import { useAuth } from '../hooks/useAuth';
import { Button, Skeleton } from '../components/ui';
import { cn } from '../lib/cn';
import {
  STATUS_STYLES,
  canCancel,
  formatPrice,
  orderStatus,
  parseShippingAddress,
} from '../lib/order';

const STEPS = [
  { key: 'PENDING', label: 'Order placed' },
  { key: 'PAID', label: 'Payment confirmed' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'DELIVERED', label: 'Delivered' },
];

const stepIndex = (status) => {
  const current = orderStatus(status);
  if (current === 'CANCELLED') return -1;
  if (current === 'PLACED') return 0;
  return STEPS.findIndex((step) => step.key === current);
};

const OrderDetail = ({ showToast }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await orderService.getOrderById(id);

      // The endpoint is not scoped by email, so never render someone else's order.
      const owner = String(data?.userEmail || '').toLowerCase();
      const me = String(user?.email || '').toLowerCase();
      if (owner && me && owner !== me) {
        setError('We couldn’t find that order on this account.');
        setOrder(null);
        return;
      }

      setOrder(data);
    } catch (err) {
      setError(err?.message || 'This order could not be loaded.');
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [id, user?.email]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleCancel = async () => {
    setConfirmingCancel(false);
    setCancelling(true);
    try {
      await orderService.cancelOrder(order.id);
      showToast && showToast('Order cancelled', 'success');
      await loadOrder();
    } catch (err) {
      showToast && showToast(err?.message || 'Could not cancel the order', 'error');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="shell py-10 lg:py-14">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-4 h-8 w-52" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="shell py-20 text-center">
        <p className="text-lg font-semibold text-ink">Order not available</p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{error}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={loadOrder}>
            <FiRefreshCw aria-hidden="true" /> Try again
          </Button>
          <Button to="/orders" variant="ghost">
            Back to orders
          </Button>
        </div>
      </div>
    );
  }

  const status = orderStatus(order.status) || 'PENDING';
  const items = order.items || [];
  const total = order.totalPrice ?? order.totalAmount ?? 0;
  const itemsTotal = items.reduce(
    (sum, item) => sum + (item.subtotal ?? (item.price || 0) * (item.quantity || 1)),
    0
  );
  const address = parseShippingAddress(order.shippingAddress);
  const currentStep = stepIndex(status);
  const paidByCard = Boolean(order.paymentIntentId);
  const placedAt = order.createdAt;

  return (
    <div className="shell py-10 lg:py-14">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
        <Link to="/orders" className="transition-colors hover:text-ink">
          Orders
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink">#{order.id}</span>
      </nav>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">Order details</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Order #{order.id}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {placedAt
              ? `Placed ${new Date(placedAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}`
              : 'Date unavailable'}
            {' · '}
            {items.length} {items.length === 1 ? 'piece' : 'pieces'}
          </p>
        </div>

        <span
          className={cn(
            'rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]',
            STATUS_STYLES[status] || 'bg-ink/[0.06] text-ink'
          )}
        >
          {status}
        </span>
      </header>

      {/* Progress */}
      {status === 'CANCELLED' ? (
        <p className="mt-8 rounded-2xl border border-line bg-surface p-5 text-[13px] text-muted">
          This order was cancelled. If you were charged, the refund is issued to the original payment
          method.
        </p>
      ) : (
        <ol className="mt-8 grid gap-4 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-4 sm:gap-2">
          {STEPS.map((step, index) => {
            const done = index <= currentStep;
            const active = index === currentStep;

            return (
              <li key={step.key} className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[11px] font-semibold',
                    done ? 'border-accent bg-accent text-accent-ink' : 'border-line text-muted'
                  )}
                >
                  {done ? <FiCheck aria-hidden="true" className="h-3.5 w-3.5" /> : index + 1}
                </span>
                <span
                  className={cn(
                    'text-[12px]',
                    active ? 'font-semibold text-ink' : done ? 'text-ink' : 'text-muted'
                  )}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-line bg-surface">
            <h2 className="border-b border-line px-5 py-4 text-sm font-semibold text-ink sm:px-6">
              Items
            </h2>

            <ul className="divide-y divide-line px-5 sm:px-6">
              {items.map((item, index) => (
                <li key={item.id ?? index} className="flex items-center gap-4 py-4">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-alt">
                    {item.productImage ? (
                      <img
                        src={item.productImage}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-[8px] font-semibold uppercase tracking-brand text-muted/60">
                        Almora
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    {item.productId ? (
                      <Link
                        to={`/products/${item.productId}`}
                        className="truncate text-[13px] font-medium text-ink transition-colors hover:text-accent"
                      >
                        {item.productName}
                      </Link>
                    ) : (
                      <p className="truncate text-[13px] font-medium text-ink">{item.productName}</p>
                    )}
                    <p className="mt-0.5 text-[11px] text-muted">
                      Qty {item.quantity} · {formatPrice(item.price)} each
                    </p>
                  </div>

                  <p className="shrink-0 text-[13px] font-medium tabular-nums text-ink">
                    {formatPrice(item.subtotal ?? (item.price || 0) * (item.quantity || 1))}
                  </p>
                </li>
              ))}
            </ul>

            {items.length === 0 && (
              <p className="px-5 py-8 text-center text-[13px] text-muted sm:px-6">
                No line items were recorded for this order.
              </p>
            )}
          </section>

          {address && (
            <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <FiMapPin aria-hidden="true" className="h-4 w-4 text-accent" /> Delivery address
              </h2>
              <address className="mt-3 space-y-0.5 text-[13px] not-italic leading-relaxed text-muted">
                {address.fullName && <p className="font-medium text-ink">{address.fullName}</p>}
                {address.address && <p>{address.address}</p>}
                {(address.city || address.state || address.pincode) && (
                  <p>{[address.city, address.state, address.pincode].filter(Boolean).join(', ')}</p>
                )}
                {address.phone && <p className="pt-1 tabular-nums">{address.phone}</p>}
              </address>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-ink">Payment</h2>
            <dl className="mt-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Method</dt>
                <dd className="flex items-center gap-1.5 text-ink">
                  {paidByCard ? (
                    <>
                      <FiCreditCard aria-hidden="true" className="h-3.5 w-3.5 text-accent" /> Card
                    </>
                  ) : (
                    <>
                      <FiPackage aria-hidden="true" className="h-3.5 w-3.5 text-accent" /> Cash on delivery
                    </>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Items</dt>
                <dd className="tabular-nums text-ink">{formatPrice(itemsTotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Shipping</dt>
                <dd className="text-accent">Free</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-3 text-base">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-semibold tabular-nums text-ink">{formatPrice(total)}</dd>
              </div>
            </dl>

            {paidByCard && order.paymentIntentId && (
              <p className="mt-3 break-all rounded-lg bg-ink/[0.04] p-2.5 text-[10px] leading-relaxed text-muted">
                Stripe reference: {order.paymentIntentId}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-2">
              {canCancel(status) && !confirmingCancel && (
                <Button variant="outline" size="sm" onClick={() => setConfirmingCancel(true)}>
                  Cancel order
                </Button>
              )}
              {canCancel(status) && confirmingCancel && (
                <div className="rounded-xl border border-danger/30 bg-danger/5 p-3">
                  <p className="text-[12px] font-medium text-ink">Cancel this order?</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                    This can’t be undone. You can place a new order afterwards.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="danger" size="sm" loading={cancelling} onClick={handleCancel}>
                      Yes, cancel
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmingCancel(false)}>
                      Keep order
                    </Button>
                  </div>
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(`/products?search=${encodeURIComponent(items[0]?.productName || '')}`)}
              >
                Buy these again
              </Button>
            </div>
          </section>

          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink transition-colors hover:text-accent"
          >
            <FiArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to all orders
          </Link>
        </aside>
      </div>
    </div>
  );
};

export default OrderDetail;

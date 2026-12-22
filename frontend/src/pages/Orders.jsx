import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowRight, FiPackage, FiRefreshCw } from 'react-icons/fi';
import orderService from '../api/orderService';
import { Button, Skeleton } from '../components/ui';
import { cn } from '../lib/cn';
import { STATUS_STYLES, canCancel, formatAddressLine, formatPrice } from '../lib/order';

const Orders = ({ showToast }) => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [confirming, setConfirming] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await orderService.getUserOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Orders could not be loaded.');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCancel = async (orderId) => {
    setConfirming(null);
    setCancelling(orderId);
    try {
      await orderService.cancelOrder(orderId);
      showToast && showToast('Order cancelled', 'success');
      await loadOrders();
    } catch (err) {
      showToast && showToast(err?.message || 'Could not cancel the order', 'error');
    } finally {
      setCancelling(null);
    }
  };

  if (loading) {
    return (
      <div className="shell py-10 lg:py-14">
        <Skeleton className="h-8 w-40" />
        <div className="mt-8 space-y-4">
          {Array.from({ length: 2 }).map((_, index) => (
            <Skeleton key={index} className="h-48 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="shell py-10 lg:py-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">Account</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Your orders</h1>
          <p className="mt-1 text-sm text-muted">
            {orders.length ? `${orders.length} ${orders.length === 1 ? 'order' : 'orders'} placed` : 'Nothing placed yet'}
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={loadOrders}>
          <FiRefreshCw aria-hidden="true" /> Refresh
        </Button>
      </header>

      {error ? (
        <div className="mt-8 rounded-2xl border border-line bg-surface p-10 text-center">
          <p className="text-sm font-medium text-ink">We couldn’t load your orders.</p>
          <p className="mt-1 text-[13px] text-muted">{error}</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={loadOrders}>
            Try again
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-line p-12 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-ink/[0.05] text-muted">
            <FiPackage aria-hidden="true" className="h-5 w-5" />
          </span>
          <h2 className="mt-5 text-lg font-semibold text-ink">No orders yet</h2>
          <p className="mt-1 text-sm text-muted">Your first order will show up here with tracking.</p>
          <Button to="/products" className="mt-6">
            Shop the collection <FiArrowRight aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {orders.map((order) => {
            const items = order.items || [];
            const status = String(order.status || '').toUpperCase();
            const total = order.totalPrice ?? order.totalAmount ?? 0;
            const placedAt = order.createdAt || order.orderDate;
            const cancellable = canCancel(status);
            const address = formatAddressLine(order.shippingAddress);

            return (
              <article key={order.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
                  <div>
                    <Link
                      to={`/orders/${order.id}`}
                      className="text-[13px] font-semibold text-ink transition-colors hover:text-accent"
                    >
                      Order #{order.id}
                    </Link>
                    {placedAt && (
                      <p className="mt-0.5 text-[11px] text-muted">
                        {new Date(placedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]',
                        STATUS_STYLES[status] || 'bg-ink/[0.06] text-ink'
                      )}
                    >
                      {status || 'PENDING'}
                    </span>
                    <p className="text-sm font-semibold tabular-nums text-ink">{formatPrice(total)}</p>
                  </div>
                </div>

                <div className="px-5 py-4 sm:px-6">
                  <ul className="divide-y divide-line">
                    {items.map((item, index) => {
                      const name = item.product?.name || item.productName || 'Piece';
                      const productId = item.product?.id || item.productId;
                      const image = item.product?.imageUrls?.[0] || item.productImage;
                      const quantity = item.quantity || 1;
                      const lineTotal = item.subtotal ?? (item.price || 0) * quantity;

                      return (
                        <li key={item.id ?? index} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                          <div className="h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-alt">
                            {image ? (
                              <img src={image} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-[8px] font-semibold uppercase tracking-brand text-muted/60">
                                Almora
                              </span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            {productId ? (
                              <Link
                                to={`/products/${productId}`}
                                className="truncate text-[13px] font-medium text-ink transition-colors hover:text-accent"
                              >
                                {name}
                              </Link>
                            ) : (
                              <p className="truncate text-[13px] font-medium text-ink">{name}</p>
                            )}
                            <p className="mt-0.5 text-[11px] text-muted">
                              Qty {quantity}
                              {item.size ? ` · Size ${item.size}` : ''} · {formatPrice(item.price)}
                            </p>
                          </div>

                          <p className="shrink-0 text-[13px] font-medium tabular-nums text-ink">
                            {formatPrice(lineTotal)}
                          </p>
                        </li>
                      );
                    })}
                  </ul>

                  {address && (
                    <p className="mt-4 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
                      <span className="font-semibold text-ink">Delivering to</span> · {address}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/orders/${order.id}`)}
                    >
                      View details
                    </Button>
                    {cancellable && confirming === order.id && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2">
                        <span className="text-[11px] font-medium text-ink">Cancel this order?</span>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={cancelling === order.id}
                          onClick={() => handleCancel(order.id)}
                        >
                          Yes, cancel
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setConfirming(null)}>
                          Keep order
                        </Button>
                      </div>
                    )}
                    {cancellable && confirming !== order.id && (
                      <Button variant="outline" size="sm" onClick={() => setConfirming(order.id)}>
                        Cancel order
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/products?search=${encodeURIComponent(items[0]?.product?.name || '')}`)}
                    >
                      Buy again
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Orders;

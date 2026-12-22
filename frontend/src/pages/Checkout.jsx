import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowRight, FiCreditCard, FiLock, FiPackage, FiRefreshCw } from 'react-icons/fi';
import { Elements } from '@stripe/react-stripe-js';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import orderService from '../api/orderService';
import paymentService from '../api/paymentService';
import StripePaymentForm from '../components/StripePaymentForm';
import { Button, Input } from '../components/ui';
import { cn } from '../lib/cn';

const formatPrice = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

const PIN_RE = /^[1-9]\d{5}$/;

/** Accepts 9876543210, 98765 43210, +91 9876543210; returns the 10 digits or null. */
const normalizePhone = (value) => {
  const cleaned = String(value || '').replace(/[\s()-]/g, '');
  const match = cleaned.match(/^(?:\+?91)?([6-9]\d{9})$/);
  return match ? match[1] : null;
};

const FIELDS = [
  { name: 'fullName', label: 'Full name', autoComplete: 'name', span: 1 },
  {
    name: 'phone',
    label: 'Phone',
    type: 'tel',
    autoComplete: 'tel',
    placeholder: '98765 43210',
    hint: '10-digit mobile number',
    maxLength: 16,
    span: 1,
  },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', span: 2 },
  { name: 'address', label: 'Address', autoComplete: 'street-address', span: 2 },
  { name: 'city', label: 'City', autoComplete: 'address-level2', span: 1 },
  { name: 'state', label: 'State', autoComplete: 'address-level1', span: 1 },
  {
    name: 'pincode',
    label: 'PIN code',
    autoComplete: 'postal-code',
    inputMode: 'numeric',
    hint: '6 digits',
    maxLength: 6,
    span: 1,
  },
];

const PAYMENT_METHODS = [
  {
    id: 'cod',
    title: 'Cash on delivery',
    copy: 'Pay in cash when the order arrives.',
    icon: FiPackage,
  },
  {
    id: 'card',
    title: 'Card',
    copy: 'Visa, Mastercard, RuPay and UPI via Stripe.',
    icon: FiCreditCard,
  },
];

const Checkout = ({ showToast }) => {
  const { cart, cartTotal, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [method, setMethod] = useState('cod');
  const [fieldErrors, setFieldErrors] = useState({});
  const [placing, setPlacing] = useState(false);

  const [stripePromise, setStripePromise] = useState(null);
  const [clientSecret, setClientSecret] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [paymentAttempt, setPaymentAttempt] = useState(0);

  const items = cart?.items || [];
  const subtotal = cart?.subtotal ?? cartTotal ?? 0;
  const tax = cart?.tax || 0;
  const discount = cart?.discount || 0;
  const total = cart?.total ?? cartTotal ?? 0;

  const detailsComplete = useMemo(
    () =>
      ['fullName', 'email', 'address', 'city', 'state'].every((key) => String(formData[key] || '').trim()) &&
      Boolean(normalizePhone(formData.phone)) &&
      PIN_RE.test(String(formData.pincode || '').trim()),
    [formData]
  );

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((state) => ({ ...state, [name]: value }));
    if (fieldErrors[name]) setFieldErrors((state) => ({ ...state, [name]: '' }));
  };

  const validateDetails = () => {
    const errors = {};
    if (!formData.fullName.trim()) errors.fullName = 'Required';
    if (!formData.email.trim()) errors.email = 'Required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errors.email = 'Check this email';
    if (!formData.phone.trim()) errors.phone = 'Required';
    else if (!normalizePhone(formData.phone)) errors.phone = 'Enter a 10-digit mobile number';
    if (!formData.address.trim()) errors.address = 'Required';
    if (!formData.city.trim()) errors.city = 'Required';
    if (!formData.state.trim()) errors.state = 'Required';
    if (!formData.pincode.trim()) errors.pincode = 'Required';
    else if (!PIN_RE.test(formData.pincode.trim())) errors.pincode = 'Enter a 6-digit PIN code';

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const shippingAddress = () => ({
    fullName: formData.fullName.trim(),
    phone: normalizePhone(formData.phone) || formData.phone.trim(),
    address: formData.address.trim(),
    city: formData.city.trim(),
    state: formData.state.trim(),
    pincode: formData.pincode.trim(),
  });

  const finishOrder = async (paymentMethod, paymentIntentId) => {
    await orderService.placeOrder(shippingAddress(), paymentMethod, paymentIntentId);
    await clearCart();
    showToast && showToast('Order placed — we’ll email you the details', 'success');
    navigate('/orders');
  };

  const handleCOD = async (event) => {
    event.preventDefault();

    if (method !== 'cod') return;

    if (!validateDetails()) {
      showToast && showToast('Complete your delivery details first', 'warning');
      return;
    }

    setPlacing(true);
    try {
      await finishOrder('cod');
    } catch (error) {
      showToast && showToast(error.message || 'Could not place the order', 'error');
    } finally {
      setPlacing(false);
    }
  };

  const handlePaymentSuccess = async (paymentIntent) => {
    setPlacing(true);
    try {
      await finishOrder('card', paymentIntent?.id);
    } catch (error) {
      showToast && showToast(error.message || 'Payment succeeded but the order failed — contact us', 'error');
    } finally {
      setPlacing(false);
    }
  };

  useEffect(() => {
    if (method !== 'card' || !cart || total <= 0) return undefined;

    let cancelled = false;

    const startPayment = async () => {
      setPaymentLoading(true);
      setPaymentError(null);

      try {
        const stripe = await paymentService.getStripe();
        if (!stripe) throw new Error('The payment gateway is unavailable right now.');

        const intent = await paymentService.createPaymentIntent(Math.round(total * 100), 'INR');
        if (!intent?.clientSecret) throw new Error('The payment could not be started.');

        if (!cancelled) {
          setStripePromise(stripe);
          setClientSecret(intent.clientSecret);
        }
      } catch (error) {
        if (!cancelled) {
          setPaymentError(error?.message || 'The payment gateway is unavailable right now.');
          setClientSecret('');
        }
      } finally {
        if (!cancelled) setPaymentLoading(false);
      }
    };

    startPayment();

    return () => {
      cancelled = true;
    };
    // total is derived from the cart; re-quote only if it changes or payment is retried.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method, total, paymentAttempt]);

  if (!items.length) {
    return (
      <div className="shell py-20">
        <div className="mx-auto max-w-md rounded-3xl border border-dashed border-line p-10 text-center">
          <h1 className="text-xl font-semibold text-ink">Nothing to check out yet</h1>
          <p className="mt-2 text-sm text-muted">Add a piece to your cart and come back.</p>
          <Button to="/products" className="mt-6">
            Shop the collection <FiArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="shell py-10 lg:py-14">
      <header>
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">Checkout</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Delivery & payment</h1>
        <p className="mt-1 text-sm text-muted">
          {items.length} {items.length === 1 ? 'piece' : 'pieces'} · {formatPrice(total)}
        </p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
        <div className="space-y-8">
          <form id="checkout-form" onSubmit={handleCOD} noValidate>
            <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
              <h2 className="text-sm font-semibold text-ink">Delivery details</h2>
              <p className="mt-1 text-[12px] text-muted">We only use these for this order.</p>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                {FIELDS.map((field) => {
                  const shared = {
                    label: field.label,
                    name: field.name,
                    value: formData[field.name],
                    onChange: handleChange,
                    error: fieldErrors[field.name],
                    type: field.type || 'text',
                    autoComplete: field.autoComplete,
                    placeholder: field.placeholder,
                    inputMode: field.inputMode,
                    hint: field.hint,
                    maxLength: field.maxLength,
                  };

                  return (
                    <div key={field.name} className={field.span === 2 ? 'sm:col-span-2' : undefined}>
                      <Input {...shared} />
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="mt-8 rounded-2xl border border-line bg-surface p-6 sm:p-8">
              <h2 className="text-sm font-semibold text-ink">Payment method</h2>

              <div className="mt-4 grid gap-3">
                {PAYMENT_METHODS.map(({ id, title, copy, icon: Icon }) => (
                  <label
                    key={id}
                    className={cn(
                      'flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition focus-within:ring-2 focus-within:ring-accent/40',
                      method === id ? 'border-ink bg-ink/[0.03]' : 'border-line hover:border-ink/30'
                    )}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={id}
                      checked={method === id}
                      onChange={() => setMethod(id)}
                      className="sr-only"
                    />
                    <span
                      className={cn(
                        'grid h-10 w-10 shrink-0 place-items-center rounded-full',
                        method === id ? 'bg-ink text-canvas' : 'bg-ink/[0.06] text-ink'
                      )}
                    >
                      <Icon aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-ink">{title}</span>
                      <span className="block text-[12px] text-muted">{copy}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-4 w-4 shrink-0 rounded-full border-2',
                        method === id ? 'border-ink bg-ink' : 'border-line'
                      )}
                    />
                  </label>
                ))}
              </div>

              {method === 'card' && (
                <div className="mt-6 border-t border-line pt-6">
                  {!detailsComplete ? (
                    <p className="text-[13px] text-muted">
                      Complete your delivery details above to continue to card payment.
                    </p>
                  ) : paymentError ? (
                    <div className="rounded-xl border border-danger/30 bg-danger/5 p-4">
                      <p className="text-[13px] text-ink">{paymentError}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => setPaymentAttempt((attempt) => attempt + 1)}
                      >
                        <FiRefreshCw aria-hidden="true" /> Try again
                      </Button>
                    </div>
                  ) : paymentLoading || !stripePromise || !clientSecret ? (
                    <div className="flex items-center gap-3 text-[13px] text-muted">
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                      />
                      Preparing secure payment…
                    </div>
                  ) : (
                    <Elements
                      stripe={stripePromise}
                      options={{
                        clientSecret,
                        appearance: {
                          theme: document.documentElement.classList.contains('dark') ? 'night' : 'stripe',
                        },
                      }}
                    >
                      <StripePaymentForm
                        clientSecret={clientSecret}
                        onSuccess={handlePaymentSuccess}
                        onError={(message) => showToast && showToast(message || 'Payment failed', 'error')}
                        loading={placing}
                        amount={total}
                      />
                    </Elements>
                  )}
                </div>
              )}
            </section>
          </form>

          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
            <FiLock aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
            Payments are processed by Stripe. Almora never stores your card details.
          </p>
        </div>

        <aside>
          <div className="sticky top-28 rounded-2xl border border-line bg-surface p-6">
            <h2 className="text-sm font-semibold text-ink">Order summary</h2>

            <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <li key={item.id} className="flex gap-3">
                  <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-surface-alt">
                    {item.productImage ? (
                      <img src={item.productImage} alt="" className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-ink">{item.productName}</p>
                    <p className="text-[11px] text-muted">
                      Qty {item.quantity}
                      {item.size ? ` · Size ${item.size}` : ''}
                    </p>
                  </div>
                  <p className="shrink-0 text-[12px] font-medium tabular-nums text-ink">
                    {formatPrice(item.subtotal ?? (item.price || 0) * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>

            <dl className="mt-5 space-y-2.5 border-t border-line pt-4 text-[13px]">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Subtotal</dt>
                <dd className="tabular-nums text-ink">{formatPrice(subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Shipping</dt>
                <dd className="text-accent">Free</dd>
              </div>
              {discount > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Discount</dt>
                  <dd className="tabular-nums text-accent">−{formatPrice(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Tax</dt>
                <dd className="tabular-nums text-ink">{formatPrice(tax)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-3 text-base">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-semibold tabular-nums text-ink">{formatPrice(total)}</dd>
              </div>
            </dl>

            {method === 'cod' ? (
              <Button type="submit" form="checkout-form" size="lg" className="mt-6 w-full" loading={placing}>
                Place order <FiArrowRight aria-hidden="true" />
              </Button>
            ) : (
              <p className="mt-6 rounded-xl bg-ink/[0.04] p-3 text-center text-[12px] text-muted">
                Complete the card details to pay {formatPrice(total)}.
              </p>
            )}

            <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
              You can cancel an order from your account before it ships.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Checkout;

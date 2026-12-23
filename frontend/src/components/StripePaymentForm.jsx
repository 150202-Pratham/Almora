import { useEffect, useState } from 'react';
import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { FiLock } from 'react-icons/fi';
import { Button } from './ui';

const formatPrice = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

const StripePaymentForm = ({ clientSecret, onSuccess, onError, loading = false, amount = 0 }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!elements) return;

    const paymentElement = elements.getElement(PaymentElement);
    if (!paymentElement) return;

    const unsubscribe = paymentElement.on('ready', () => setIsReady(true));
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [elements]);

  const handleSubmit = async () => {
    if (!stripe || !elements) {
      setErrorMessage('Payments are still loading — try again in a moment.');
      return;
    }

    if (!isReady) {
      setErrorMessage('The card form is still loading — try again in a moment.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage('');

    try {
      const { error: submitError } = await elements.submit();
      if (submitError) {
        setErrorMessage(submitError.message || 'The payment details are incomplete.');
        onError?.(submitError.message || 'Payment failed');
        return;
      }

      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret,
        confirmParams: { return_url: `${window.location.origin}/orders` },
        redirect: 'if_required',
      });

      if (error) {
        setErrorMessage(error.message || 'The payment did not go through.');
        onError?.(error.message || 'Payment failed');
        return;
      }

      if (paymentIntent) onSuccess?.(paymentIntent);
    } catch (error) {
      setErrorMessage(error.message || 'The payment did not go through.');
      onError?.(error.message || 'Payment failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const busy = isProcessing || loading;

  return (
    <div>
      <div className="rounded-xl border border-line bg-canvas p-4">
        <PaymentElement
          options={{
            layout: 'tabs',
            defaultValues: { billingDetails: { email: '', name: '' } },
          }}
        />
      </div>

      {errorMessage && (
        <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/5 p-3 text-[12px] text-ink">
          {errorMessage}
        </p>
      )}

      <Button
        type="button"
        size="lg"
        className="mt-4 w-full"
        onClick={handleSubmit}
        loading={busy}
        disabled={!stripe || !elements}
      >
        {isReady ? `Pay ${formatPrice(amount)}` : 'Loading card form…'}
      </Button>

      <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
        <FiLock aria-hidden="true" className="h-3 w-3 text-accent" /> Secured by Stripe
      </p>
    </div>
  );
};

export default StripePaymentForm;

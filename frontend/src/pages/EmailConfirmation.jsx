import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiAlertCircle, FiCheckCircle, FiMail } from 'react-icons/fi';
import authService from '../api/authService';
import { Button } from '../components/ui';

const EmailConfirmation = ({ showToast }) => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('');
  const token = searchParams.get('token');

  useEffect(() => {
    if (!token) {
      setStatus('pending');
      return;
    }

    let cancelled = false;

    const verify = async () => {
      try {
        await authService.verifyEmail(token);
        if (cancelled) return;
        setStatus('success');
        setMessage('Your email is verified. You can sign in and shop.');
        showToast && showToast('Email verified', 'success');
      } catch (error) {
        if (cancelled) return;
        setStatus('error');
        setMessage(error?.message || 'This verification link has expired or was already used.');
      }
    };

    verify();
    return () => {
      cancelled = true;
    };
  }, [token, showToast]);

  return (
    <div className="shell py-20">
      <div className="mx-auto max-w-md rounded-3xl border border-line bg-surface p-8 text-center sm:p-10">
        {status === 'verifying' && (
          <>
            <span
              aria-hidden="true"
              className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent"
            />
            <h1 className="mt-5 text-xl font-semibold text-ink">Verifying your email</h1>
            <p className="mt-2 text-sm text-muted">One moment while we confirm the link.</p>
          </>
        )}

        {status === 'success' && (
          <>
            <FiCheckCircle aria-hidden="true" className="mx-auto h-10 w-10 text-accent" />
            <h1 className="mt-5 text-xl font-semibold text-ink">Email verified</h1>
            <p className="mt-2 text-sm text-muted">{message}</p>
            <Button to="/login" className="mt-6 w-full">
              Continue to sign in
            </Button>
          </>
        )}

        {status === 'error' && (
          <>
            <FiAlertCircle aria-hidden="true" className="mx-auto h-10 w-10 text-danger" />
            <h1 className="mt-5 text-xl font-semibold text-ink">Verification failed</h1>
            <p className="mt-2 text-sm text-muted">{message}</p>
            <Button to="/register" className="mt-6 w-full">
              Create the account again
            </Button>
            <Button to="/login" variant="ghost" className="mt-2 w-full">
              Go to sign in
            </Button>
          </>
        )}

        {status === 'pending' && (
          <>
            <FiMail aria-hidden="true" className="mx-auto h-10 w-10 text-accent" />
            <h1 className="mt-5 text-xl font-semibold text-ink">Check your inbox</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              We sent a verification link to your email address. Open it to activate your account — the
              link stays valid for 24 hours.
            </p>
            <p className="mt-3 rounded-xl bg-ink/[0.04] p-3 text-[12px] text-muted">
              Nothing arrived? Check spam, then try signing in — some inboxes delay delivery.
            </p>
            <Button to="/login" className="mt-6 w-full">
              Back to sign in
            </Button>
            <Link
              to="/contact-us"
              className="mt-4 inline-block text-[12px] font-medium text-muted underline decoration-line underline-offset-4 hover:text-ink"
            >
              Need help?
            </Link>
          </>
        )}
      </div>
    </div>
  );
};

export default EmailConfirmation;

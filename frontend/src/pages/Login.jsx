import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FiArrowRight, FiLock } from 'react-icons/fi';
import { useAuth } from '../hooks/useAuth';
import { Button, Input } from '../components/ui';
import womenImage from '../assets/home/women.jpg';

const Login = ({ showToast }) => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((state) => ({ ...state, [name]: value }));
    if (fieldErrors[name]) setFieldErrors((state) => ({ ...state, [name]: '' }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const errors = {};
    if (!formData.email.trim()) errors.email = 'Enter your email address';
    if (!formData.password) errors.password = 'Enter your password';

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    const result = await login(formData);
    setLoading(false);

    if (result.success) {
      showToast && showToast('Welcome back', 'success');
      const safeRedirect = redirect && redirect.startsWith('/') && !redirect.startsWith('//');
      navigate(safeRedirect ? redirect : '/');
    } else {
      showToast && showToast(result.error || 'Those details did not match an account', 'error');
    }
  };

  return (
    <div className="shell py-10 lg:py-16">
      <div className="grid overflow-hidden rounded-3xl border border-line bg-surface lg:grid-cols-2">
        <div className="order-2 px-6 py-10 sm:px-12 lg:order-1 lg:py-16">
          <div className="mx-auto w-full max-w-sm">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-accent">Account</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Welcome back</h1>
            <p className="mt-2 text-sm text-muted">Sign in to see your cart, orders and saved details.</p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                error={fieldErrors.email}
              />

              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                error={fieldErrors.password}
              />

              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Sign in <FiArrowRight aria-hidden="true" />
              </Button>
            </form>

            <p className="mt-6 text-center text-[13px] text-muted">
              New to Almora?{' '}
              <Link to="/register" className="font-semibold text-ink underline decoration-line underline-offset-4 hover:text-accent">
                Create an account
              </Link>
            </p>

            <p className="mt-8 flex items-start gap-2 text-[11px] leading-relaxed text-muted">
              <FiLock aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              Your details are used only for orders and delivery updates.
            </p>
          </div>
        </div>

        <div className="relative order-1 hidden min-h-[320px] lg:order-2 lg:block">
          <img
            src={womenImage}
            alt="Model wearing a long oatmeal linen dress"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-10">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-white/70">The studio</p>
            <p className="mt-2 max-w-xs text-2xl font-semibold leading-tight text-white">
              Fewer pieces, cut to last.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;

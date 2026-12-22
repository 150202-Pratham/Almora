import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowRight, FiCheck } from 'react-icons/fi';
import { useAuth } from '../hooks/useAuth';
import { Button, Input } from '../components/ui';
import menImage from '../assets/home/men.jpg';

const Register = ({ showToast }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((state) => ({ ...state, [name]: value }));
    if (fieldErrors[name]) setFieldErrors((state) => ({ ...state, [name]: '' }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const errors = {};
    if (!formData.name.trim()) errors.name = 'Enter your name';
    if (!formData.email.trim()) errors.email = 'Enter your email address';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errors.email = 'That email looks incomplete';
    if (!formData.password) errors.password = 'Choose a password';
    else if (formData.password.length < 6) errors.password = 'Use at least 6 characters';
    if (formData.password !== formData.confirmPassword) errors.confirmPassword = 'Passwords do not match';

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    const result = await register({
      name: formData.name,
      email: formData.email,
      password: formData.password,
      phone: formData.phone,
    });
    setLoading(false);

    if (result.success) {
      showToast && showToast('Account created — check your email to verify it', 'success');
      navigate('/email-confirmation');
    } else {
      showToast && showToast(result.error || 'Could not create the account', 'error');
    }
  };

  return (
    <div className="shell py-10 lg:py-16">
      <div className="grid overflow-hidden rounded-3xl border border-line bg-surface lg:grid-cols-2">
        <div className="px-6 py-10 sm:px-12 lg:py-16">
          <div className="mx-auto w-full max-w-sm">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-accent">Join Almora</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Create an account</h1>
            <p className="mt-2 text-sm text-muted">
              Save your cart, follow orders and keep your delivery details in one place.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
              <Input
                label="Full name"
                name="name"
                autoComplete="name"
                placeholder="Your name"
                value={formData.name}
                onChange={handleChange}
                error={fieldErrors.name}
              />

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
                label="Phone (optional)"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="+91 00000 00000"
                value={formData.phone}
                onChange={handleChange}
              />

              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={formData.password}
                onChange={handleChange}
                error={fieldErrors.password}
              />

              <Input
                label="Confirm password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={formData.confirmPassword}
                onChange={handleChange}
                error={fieldErrors.confirmPassword}
              />

              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Create account <FiArrowRight aria-hidden="true" />
              </Button>
            </form>

            <p className="mt-6 text-center text-[13px] text-muted">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-ink underline decoration-line underline-offset-4 hover:text-accent">
                Sign in
              </Link>
            </p>

            <p className="mt-6 text-[11px] leading-relaxed text-muted">
              By creating an account you agree to our terms of service and privacy policy.
            </p>
          </div>
        </div>

        <div className="relative hidden min-h-[320px] lg:block">
          <img
            src={menImage}
            alt="Model wearing a charcoal wool overshirt and pleated trousers"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-10">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-white/70">Members</p>
            <p className="mt-2 max-w-xs text-2xl font-semibold leading-tight text-white">
              Your cart, orders and details — kept together.
            </p>
            <ul className="mt-5 space-y-2 text-[13px] text-white/80">
              {['Save pieces between visits', 'Track every order', 'Faster checkout next time'].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <FiCheck aria-hidden="true" className="h-3.5 w-3.5 text-accent" /> {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;

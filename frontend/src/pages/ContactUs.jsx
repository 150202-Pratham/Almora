import { useState } from 'react';
import { FiClock, FiMail, FiMapPin, FiPhone, FiPlus } from 'react-icons/fi';
import axiosInstance from '../api/axios';
import { Button, Input } from '../components/ui';

const CONTACT_DETAILS = [
  {
    icon: FiMail,
    label: 'Email',
    value: 'support@almora.com',
    href: 'mailto:support@almora.com',
  },
  {
    icon: FiPhone,
    label: 'Phone',
    value: '+91 8295756906',
    href: 'tel:+918295756906',
  },
  {
    icon: FiMapPin,
    label: 'Studio',
    value: '123 Craft Street, Almora, Yamunanagar, India 135001',
    href: null,
  },
];

const FAQS = [
  {
    q: 'How long does shipping take?',
    a: 'Orders leave the studio within 2–3 business days. Standard delivery takes another 5–7 days.',
  },
  {
    q: 'Can I return a piece?',
    a: 'Write to us within 30 days of delivery with your order number and we will arrange a return for unworn pieces.',
  },
  {
    q: 'How do I track my order?',
    a: 'Sign in and open Orders — every order shows its current status and what happens next.',
  },
  {
    q: 'Do you restock sold-out pieces?',
    a: 'Most styles are cut once in a small batch. If a piece sells out we may run it again; ask us and we will let you know.',
  },
];

const ContactUs = () => {
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const [sending, setSending] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((state) => ({ ...state, [name]: value }));
    if (errors[name]) setErrors((state) => ({ ...state, [name]: '' }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {};
    if (!formData.name.trim()) nextErrors.name = 'Enter your name';
    if (!formData.email.trim()) nextErrors.email = 'Enter your email';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) nextErrors.email = 'Check this email';
    if (!formData.subject.trim()) nextErrors.subject = 'Add a subject';
    if (formData.message.trim().length < 10) nextErrors.message = 'Tell us a little more (10+ characters)';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSending(true);
    setStatus(null);

    try {
      await axiosInstance.post('/contact', formData);
      setStatus({ type: 'success', message: 'Thanks — your message is with the studio. We reply within one working day.' });
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (error) {
      setStatus({
        type: 'error',
        message: error?.response?.data?.message || 'The message could not be sent. Please try again.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="shell py-10 lg:py-14">
      <header className="max-w-2xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">Contact</p>
        <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
          Talk to the studio
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Questions about fit, fabric or an order — write to us and a person, not a bot, will answer.
        </p>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-14">
        <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-sm font-semibold text-ink">Send a message</h2>

          {status && (
            <p
              role="status"
              className={
                status.type === 'success'
                  ? 'mt-4 rounded-xl border border-accent/30 bg-accent/5 p-3 text-[13px] text-ink'
                  : 'mt-4 rounded-xl border border-danger/30 bg-danger/5 p-3 text-[13px] text-ink'
              }
            >
              {status.message}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                label="Full name"
                name="name"
                autoComplete="name"
                value={formData.name}
                onChange={handleChange}
                error={errors.name}
              />
              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                error={errors.email}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                label="Phone (optional)"
                name="phone"
                type="tel"
                autoComplete="tel"
                value={formData.phone}
                onChange={handleChange}
              />
              <Input
                label="Subject"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                error={errors.subject}
              />
            </div>

            <div>
              <label htmlFor="message" className="mb-2 block text-[13px] font-semibold text-ink">
                Message
              </label>
              <textarea
                id="message"
                name="message"
                rows={5}
                value={formData.message}
                onChange={handleChange}
                placeholder="Tell us what you need help with"
                className="w-full resize-none rounded-xl border border-line bg-canvas p-3 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-accent focus:ring-4 focus:ring-accent/15"
              />
              {errors.message && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
                  {errors.message}
                </p>
              )}
            </div>

            <Button type="submit" loading={sending} size="lg">
              Send message
            </Button>
          </form>
        </section>

        <aside className="space-y-4">
          {CONTACT_DETAILS.map(({ icon: Icon, label, value, href }) => (
            <div key={label} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex items-center gap-2 text-muted">
                <Icon aria-hidden="true" className="h-4 w-4 text-accent" />
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em]">{label}</p>
              </div>
              {href ? (
                <a href={href} className="mt-2 block text-[13px] text-ink transition-colors hover:text-accent">
                  {value}
                </a>
              ) : (
                <p className="mt-2 text-[13px] leading-relaxed text-ink">{value}</p>
              )}
            </div>
          ))}

          <div className="rounded-2xl bg-ink p-5">
            <div className="flex items-center gap-2 text-canvas/60">
              <FiClock aria-hidden="true" className="h-4 w-4" />
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em]">Response time</p>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-canvas">
              Within one working day, Monday to Saturday.
            </p>
          </div>
        </aside>
      </div>

      <section className="mt-16">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">Common questions</h2>
        <div className="mt-6 divide-y divide-line border-y border-line">
          {FAQS.map((faq) => (
            <details key={faq.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[13px] font-semibold text-ink">
                {faq.q}
                <FiPlus aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-open:rotate-45" />
              </summary>
              <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
};

export default ContactUs;

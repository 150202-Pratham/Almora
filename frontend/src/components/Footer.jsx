import { Link } from 'react-router-dom';
import { FiArrowUp } from 'react-icons/fi';

const SHOP_LINKS = [
  { label: 'New in', to: '/new-arrivals' },
  { label: 'Women', to: '/products?category=WOMEN' },
  { label: 'Men', to: '/products?category=MEN' },
  { label: 'All pieces', to: '/products' },
];

const ACCOUNT_LINKS = [
  { label: 'Your cart', to: '/cart' },
  { label: 'Order history', to: '/orders' },
  { label: 'Profile settings', to: '/profile-settings' },
  { label: 'Sign in', to: '/login' },
];

const HOUSE_LINKS = [
  { label: 'Our story', to: '/about-us' },
  { label: 'Contact us', to: '/contact-us' },
  { label: 'Create an account', to: '/register' },
];

const FooterLink = ({ to, children }) => (
  <Link
    to={to}
    className="text-[13px] text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
  >
    {children}
  </Link>
);

const Footer = () => {
  const year = new Date().getFullYear();

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="shell grid gap-12 py-14 md:grid-cols-12 md:py-16">
        <div className="md:col-span-5">
          <Link
            to="/"
            className="inline-block rounded-sm text-[17px] font-extrabold tracking-brand text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            ALMORA
          </Link>
          <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted">
            Considered clothing made in small runs. Natural materials, honest prices, and pieces
            designed to outlive the season.
          </p>
          <p className="mt-5 text-[12px] font-medium uppercase tracking-[0.14em] text-muted">
            Free shipping over ₹999
          </p>
        </div>

        <nav aria-label="Shop" className="md:col-span-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink">Shop</h3>
          <ul className="mt-4 space-y-2.5">
            {SHOP_LINKS.map((link) => (
              <li key={link.label}>
                <FooterLink to={link.to}>{link.label}</FooterLink>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Account" className="md:col-span-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink">Account</h3>
          <ul className="mt-4 space-y-2.5">
            {ACCOUNT_LINKS.map((link) => (
              <li key={link.label}>
                <FooterLink to={link.to}>{link.label}</FooterLink>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="House" className="md:col-span-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink">House</h3>
          <ul className="mt-4 space-y-2.5">
            {HOUSE_LINKS.map((link) => (
              <li key={link.label}>
                <FooterLink to={link.to}>{link.label}</FooterLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="shell flex flex-col-reverse items-start gap-4 py-6 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Almora. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <span>Prices in INR, inclusive of taxes</span>
            <button
              type="button"
              onClick={scrollToTop}
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 font-medium text-ink transition hover:border-ink/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              Back to top <FiArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

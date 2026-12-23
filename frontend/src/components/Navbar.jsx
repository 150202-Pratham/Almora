import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { FiChevronDown, FiMenu, FiSearch, FiShoppingBag, FiUser } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import productService from '../api/productService';
import { Button, Drawer, Modal, ThemeToggle } from './ui';
import { cn } from '../lib/cn';

const NAV_LINKS = [
  { label: 'New In', to: '/new-arrivals' },
  { label: 'Women', to: '/products?category=WOMEN', category: 'WOMEN' },
  { label: 'Men', to: '/products?category=MEN', category: 'MEN' },
  { label: 'Collections', to: '/products', category: 'ALL' },
  { label: 'Contact', to: '/contact-us' },
];

const formatPrice = (value) =>
  typeof value === 'number' ? `₹${value.toLocaleString('en-IN')}` : '';

const Navbar = () => {
  const { isAuthenticated, user, logout } = useAuth();
  const { cartCount } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const accountRef = useRef(null);

  const activeCategory = new URLSearchParams(location.search).get('category')?.toUpperCase();

  const isLinkActive = (link) => {
    if (link.category) {
      return location.pathname === '/products' && (activeCategory || 'ALL') === link.category;
    }
    return location.pathname === link.to;
  };

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.search]);

  // Account menu: close on outside click or Escape.
  useEffect(() => {
    if (!accountOpen) return undefined;

    const onPointerDown = (event) => {
      if (accountRef.current && !accountRef.current.contains(event.target)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setAccountOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

  // Debounced keyword suggestions against GET /products?keyword=&size=5.
  useEffect(() => {
    const term = query.trim();

    if (!searchOpen || term.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return undefined;
    }

    let active = true;
    setSearching(true);

    const timer = window.setTimeout(async () => {
      try {
        const page = await productService.getProducts({ keyword: term, size: 5 });
        if (active) setSuggestions(page.content);
      } catch (error) {
        if (active) setSuggestions([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, searchOpen]);

  const goToSearch = (event) => {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    navigate(`/products?search=${encodeURIComponent(term)}`);
    setSearchOpen(false);
    setMobileOpen(false);
  };

  const handleConfirmLogout = () => {
    logout();
    setLogoutOpen(false);
    setAccountOpen(false);
    setMobileOpen(false);
    toast.success('You have been signed out');
    navigate('/');
  };

  const badgeLabel = cartCount > 9 ? '9+' : cartCount;

  return (
    <>
      <header className="sticky top-0 z-50">
        {/* Announcement strip */}
        <div className="bg-ink text-canvas">
          <div className="shell flex h-9 items-center justify-center gap-2 text-[11px] font-medium tracking-[0.06em]">
            <span className="text-center">Complimentary shipping on orders over ₹999</span>
            <span aria-hidden="true" className="hidden opacity-40 sm:inline">
              ·
            </span>
            <Link
              to="/new-arrivals"
              className="hidden underline decoration-canvas/40 underline-offset-4 transition hover:decoration-canvas sm:inline"
            >
              Shop new in
            </Link>
          </div>
        </div>

        {/* Main bar */}
        <div className="border-b border-line bg-canvas/85 backdrop-blur-xl supports-[backdrop-filter]:bg-canvas/70">
          <div className="shell flex h-16 items-center gap-2 lg:h-[72px] lg:gap-4">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              className="-ml-2 grid h-10 w-10 place-items-center rounded-full text-ink transition hover:bg-ink/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 lg:hidden"
            >
              <FiMenu aria-hidden="true" className="h-5 w-5" />
            </button>

            <Link
              to="/"
              aria-label="Almora home"
              className="group flex items-baseline gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              <span className="text-[18px] font-extrabold tracking-brand text-ink sm:text-[19px]">
                ALMORA
              </span>
              <span className="hidden text-[9px] font-semibold uppercase tracking-[0.28em] text-muted lg:block">
                Himalaya
              </span>
            </Link>

            {/* Desktop navigation */}
            <nav aria-label="Primary" className="ml-6 hidden items-center gap-7 lg:flex">
              {NAV_LINKS.map((link) => {
                const active = isLinkActive(link);
                return (
                  <Link
                    key={link.label}
                    to={link.to}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative py-2 text-[13px] font-medium tracking-[0.02em] transition-colors',
                      active ? 'text-ink' : 'text-muted hover:text-ink'
                    )}
                  >
                    {link.label}
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute -bottom-0.5 left-0 h-px w-full origin-left bg-accent transition-transform duration-300',
                        active ? 'scale-x-100' : 'scale-x-0'
                      )}
                    />
                  </Link>
                );
              })}
            </nav>

            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              {/* Desktop search */}
              <div
                className="relative hidden md:block"
                onFocus={() => setSearchOpen(true)}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false);
                }}
              >
                <form role="search" onSubmit={goToSearch}>
                  <label htmlFor="navbar-search" className="sr-only">
                    Search products
                  </label>
                  <FiSearch
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  />
                  <input
                    id="navbar-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') setSearchOpen(false);
                    }}
                    placeholder="Search pieces"
                    autoComplete="off"
                    aria-expanded={searchOpen && query.trim().length >= 2}
                    className="h-10 w-40 rounded-full border border-line bg-surface/70 pl-10 pr-4 text-[13px] text-ink outline-none transition placeholder:text-muted/80 focus:w-64 focus:border-accent focus:ring-2 focus:ring-accent/20 xl:w-56 xl:focus:w-72"
                  />
                </form>

                {searchOpen && query.trim().length >= 2 && (
                  <div className="absolute right-0 top-[calc(100%+10px)] w-80 overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
                    {searching && suggestions.length === 0 ? (
                      <p className="px-4 py-4 text-xs text-muted">Searching…</p>
                    ) : suggestions.length > 0 ? (
                      <>
                        <ul className="max-h-80 overflow-y-auto py-1">
                          {suggestions.map((product) => (
                            <li key={product.id}>
                              <Link
                                to={`/products/${product.id}`}
                                onClick={() => setSearchOpen(false)}
                                className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-ink/[0.04]"
                              >
                                <img
                                  src={product.imageUrls?.[0]}
                                  alt=""
                                  loading="lazy"
                                  className="h-11 w-11 shrink-0 rounded-lg bg-surface-alt object-cover"
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[13px] font-medium text-ink">
                                    {product.name}
                                  </span>
                                  <span className="block text-[11px] text-muted">
                                    {product.brand || product.subCategory}
                                  </span>
                                </span>
                                <span className="text-[12px] font-semibold text-ink">
                                  {formatPrice(product.price)}
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          onClick={goToSearch}
                          className="block w-full border-t border-line px-4 py-3 text-left text-[12px] font-semibold text-accent transition hover:bg-accent/5"
                        >
                          See all results for “{query.trim()}”
                        </button>
                      </>
                    ) : (
                      <p className="px-4 py-4 text-xs text-muted">
                        No pieces match “{query.trim()}”.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <ThemeToggle />

              {/* Account (desktop) */}
              <div className="relative hidden lg:block" ref={accountRef}>
                {isAuthenticated ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setAccountOpen((open) => !open)}
                      aria-expanded={accountOpen}
                      aria-haspopup="menu"
                      className="flex h-10 items-center gap-2 rounded-full px-2.5 text-[13px] font-medium text-ink transition hover:bg-ink/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                    >
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-accent/10 text-[11px] font-bold uppercase text-accent">
                        {(user?.name || 'A').trim().charAt(0)}
                      </span>
                      <span className="max-w-[7rem] truncate">
                        {user?.name?.split(' ')[0] || 'Account'}
                      </span>
                      <FiChevronDown
                        aria-hidden="true"
                        className={cn(
                          'h-3.5 w-3.5 text-muted transition-transform',
                          accountOpen && 'rotate-180'
                        )}
                      />
                    </button>

                    {accountOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 top-[calc(100%+8px)] w-60 overflow-hidden rounded-2xl border border-line bg-surface p-2 shadow-lift"
                      >
                        <div className="px-3 py-2">
                          <p className="truncate text-[13px] font-semibold text-ink">{user?.name}</p>
                          <p className="truncate text-[11px] text-muted">{user?.email}</p>
                        </div>
                        <div className="my-1 h-px bg-line" />
                        <Link
                          role="menuitem"
                          to="/orders"
                          className="block rounded-lg px-3 py-2 text-[13px] text-ink transition hover:bg-ink/[0.05]"
                        >
                          Your orders
                        </Link>
                        <Link
                          role="menuitem"
                          to="/profile-settings"
                          className="block rounded-lg px-3 py-2 text-[13px] text-ink transition hover:bg-ink/[0.05]"
                        >
                          Profile &amp; addresses
                        </Link>
                        {user?.role === 'ADMIN' && (
                          <Link
                            role="menuitem"
                            to="/admin"
                            className="block rounded-lg px-3 py-2 text-[13px] font-medium text-accent transition hover:bg-accent/5"
                          >
                            Admin dashboard
                          </Link>
                        )}
                        <div className="my-1 h-px bg-line" />
                        <button
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            setAccountOpen(false);
                            setLogoutOpen(true);
                          }}
                          className="block w-full rounded-lg px-3 py-2 text-left text-[13px] font-medium text-danger transition hover:bg-danger/5"
                        >
                          Sign out
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <Button to="/login" variant="ghost" size="sm">
                      Sign in
                    </Button>
                    <Button to="/register" size="sm">
                      Join
                    </Button>
                  </div>
                )}
              </div>

              {/* Cart */}
              <Link
                to="/cart"
                aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : 'Cart, empty'}
                className="relative grid h-10 w-10 place-items-center rounded-full text-ink transition hover:bg-ink/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <FiShoppingBag aria-hidden="true" className="h-5 w-5" />
                {cartCount > 0 && (
                  <motion.span
                    key={cartCount}
                    initial={reduceMotion ? false : { scale: 0.6 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 16 }}
                    className="absolute right-0 top-0 grid h-5 min-w-[20px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-ink"
                  >
                    {badgeLabel}
                  </motion.span>
                )}
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile menu */}
      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} title="Menu" side="right">
        <form role="search" onSubmit={goToSearch} className="mb-6">
          <label htmlFor="mobile-search" className="sr-only">
            Search products
          </label>
          <div className="relative">
            <FiSearch
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              id="mobile-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search pieces"
              className="h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-4 text-sm text-ink outline-none transition placeholder:text-muted/80 focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>
        </form>

        <nav aria-label="Mobile" className="flex flex-col">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'border-b border-line py-3.5 text-[15px] font-medium transition-colors',
                isLinkActive(link) ? 'text-accent' : 'text-ink hover:text-accent'
              )}
            >
              {link.label}
            </Link>
          ))}
          <Link
            to="/about-us"
            onClick={() => setMobileOpen(false)}
            className="border-b border-line py-3.5 text-[15px] font-medium text-ink transition-colors hover:text-accent"
          >
            About
          </Link>
        </nav>

        <div className="mt-6 space-y-3">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-3 rounded-xl bg-surface-alt px-3 py-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-accent/10 text-xs font-bold uppercase text-accent">
                  {(user?.name || 'A').trim().charAt(0)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-ink">{user?.name}</p>
                  <p className="truncate text-[11px] text-muted">{user?.email}</p>
                </div>
              </div>
              <Link
                to="/orders"
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm text-ink transition hover:bg-ink/[0.05]"
              >
                Your orders
              </Link>
              <Link
                to="/profile-settings"
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm text-ink transition hover:bg-ink/[0.05]"
              >
                Profile &amp; addresses
              </Link>
              {isAuthenticated && user?.role === 'ADMIN' && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-xl px-3 py-2.5 text-sm font-medium text-accent transition hover:bg-accent/5"
                >
                  Admin dashboard
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setLogoutOpen(true);
                }}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-danger transition hover:bg-danger/5"
              >
                Sign out
              </button>
            </>
          ) : (
            <div className="grid gap-2">
              <Button to="/login" onClick={() => setMobileOpen(false)} variant="outline">
                <FiUser aria-hidden="true" /> Sign in
              </Button>
              <Button to="/register" onClick={() => setMobileOpen(false)}>
                Create account
              </Button>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-line pt-5">
          <span className="text-[13px] font-medium text-muted">Appearance</span>
          <ThemeToggle />
        </div>
      </Drawer>

      {/* Sign-out confirmation */}
      <Modal
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title="Sign out?"
        description="You can sign back in anytime with your email and password."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setLogoutOpen(false)}>
              Stay signed in
            </Button>
            <Button variant="danger" onClick={handleConfirmLogout}>
              Sign out
            </Button>
          </>
        }
      />
    </>
  );
};

export default Navbar;

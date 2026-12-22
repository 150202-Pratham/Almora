import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';

const BASE =
  'relative inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold tracking-tight ' +
  'transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-out ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 ' +
  'focus-visible:ring-offset-canvas active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50';

const VARIANTS = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-strong shadow-soft',
  secondary: 'bg-ink text-canvas hover:bg-ink/90',
  outline: 'border border-line bg-transparent text-ink hover:border-ink/40 hover:bg-ink/[0.03]',
  ghost: 'text-ink hover:bg-ink/[0.06]',
  danger: 'bg-danger text-white hover:bg-danger/90',
  glass: 'border border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20',
};

const SIZES = {
  sm: 'h-9 px-4 text-[13px]',
  md: 'h-11 px-6 text-sm',
  lg: 'h-12 px-8 text-[15px]',
  icon: 'h-10 w-10',
};

const Spinner = () => (
  <span
    aria-hidden="true"
    className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
  />
);

/**
 * Button renders a <button>, a router <Link> (via `to`) or an <a> (via `href`).
 */
const Button = forwardRef(function Button(
  {
    to,
    href,
    variant = 'primary',
    size = 'md',
    loading = false,
    className,
    children,
    disabled = false,
    type = 'button',
    ...props
  },
  ref
) {
  const classes = cn(BASE, VARIANTS[variant], SIZES[size], className);
  const content = (
    <>
      {loading && <Spinner />}
      {children}
    </>
  );

  if (to) {
    return (
      <Link ref={ref} to={to} className={classes} aria-disabled={disabled || loading || undefined} {...props}>
        {content}
      </Link>
    );
  }

  if (href) {
    return (
      <a ref={ref} href={href} className={classes} {...props}>
        {content}
      </a>
    );
  }

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {content}
    </button>
  );
});

export default Button;

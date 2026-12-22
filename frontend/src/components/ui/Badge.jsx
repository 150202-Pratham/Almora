import { cn } from '../../lib/cn';

const VARIANTS = {
  neutral: 'bg-ink/10 text-ink',
  accent: 'bg-accent/10 text-accent',
  outline: 'border border-line text-muted',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
};

const SIZES = {
  sm: 'px-2 py-0.5 text-[10px]',
  md: 'px-2.5 py-1 text-[11px]',
};

const Badge = ({ children, variant = 'neutral', size = 'md', className, ...props }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full font-semibold uppercase tracking-[0.08em]',
      VARIANTS[variant] || VARIANTS.neutral,
      SIZES[size] || SIZES.md,
      className
    )}
    {...props}
  >
    {children}
  </span>
);

export default Badge;

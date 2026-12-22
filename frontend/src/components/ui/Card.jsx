import { forwardRef } from 'react';
import { cn } from '../../lib/cn';

/** Surface card. `interactive` adds the hover lift used on product tiles. */
const Card = forwardRef(function Card({ className, interactive = false, ...props }, ref) {
  return (
    <div
      ref={ref}
      className={cn(
        'rounded-2xl border border-line bg-surface shadow-soft',
        interactive &&
          'transition duration-300 ease-out hover:-translate-y-1 hover:shadow-lift motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        className
      )}
      {...props}
    />
  );
});

export const CardHeader = ({ className, ...props }) => (
  <div className={cn('flex flex-col gap-1 p-6', className)} {...props} />
);

export const CardTitle = ({ as: Tag = 'h3', className, ...props }) => (
  <Tag className={cn('text-base font-semibold tracking-tight text-ink', className)} {...props} />
);

export const CardDescription = ({ className, ...props }) => (
  <p className={cn('text-sm leading-relaxed text-muted', className)} {...props} />
);

export const CardContent = ({ className, ...props }) => (
  <div className={cn('px-6 pb-6', className)} {...props} />
);

export default Card;

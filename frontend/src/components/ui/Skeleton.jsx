import { cn } from '../../lib/cn';

/** Shimmering placeholder. Falls back to a static block with reduced motion. */
const Skeleton = ({ className, ...props }) => (
  <div
    aria-hidden="true"
    className={cn('relative overflow-hidden rounded-xl bg-ink/[0.07] dark:bg-white/[0.08]', className)}
    {...props}
  >
    <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/40 to-transparent motion-reduce:hidden dark:via-white/[0.06]" />
  </div>
);

export const SkeletonText = ({ lines = 3, className }) => (
  <div className={cn('space-y-2', className)}>
    {Array.from({ length: lines }).map((_, index) => (
      <Skeleton
        key={index}
        className={cn('h-3.5 rounded-md', index === lines - 1 ? 'w-2/3' : 'w-full')}
      />
    ))}
  </div>
);

export default Skeleton;

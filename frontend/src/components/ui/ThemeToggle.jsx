import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FiMoon, FiSun } from 'react-icons/fi';
import { useTheme } from '../../hooks/useTheme';
import { cn } from '../../lib/cn';

/** Animated sun/moon toggle. Switches between explicit light and dark. */
const ThemeToggle = ({ className }) => {
  const { isDark, toggleTheme } = useTheme();
  const reduceMotion = useReducedMotion();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={isDark}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className={cn(
        'relative grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-line bg-surface/60 text-ink',
        'transition-colors duration-200 hover:border-ink/25 hover:bg-ink/[0.04]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
        className
      )}
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.span
          key={isDark ? 'moon' : 'sun'}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.6 }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, rotate: 0, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.6 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="grid place-items-center"
        >
          {isDark ? (
            <FiMoon aria-hidden="true" className="h-[18px] w-[18px]" />
          ) : (
            <FiSun aria-hidden="true" className="h-[18px] w-[18px]" />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
};

export default ThemeToggle;

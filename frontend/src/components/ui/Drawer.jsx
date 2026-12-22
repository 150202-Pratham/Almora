import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FiX } from 'react-icons/fi';
import { cn } from '../../lib/cn';

const PANELS = {
  right: 'inset-y-0 right-0 h-full w-[min(92vw,26rem)] border-l',
  left: 'inset-y-0 left-0 h-full w-[min(92vw,26rem)] border-r',
  bottom: 'inset-x-0 bottom-0 max-h-[88vh] w-full rounded-t-3xl border-t',
};

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Slide-over panel used for the mobile menu (and later, the cart). */
const Drawer = ({ open, onClose, title, children, footer, side = 'right', className }) => {
  const panelRef = useRef(null);
  const restoreRef = useRef(null);
  const titleId = useId();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;

    restoreRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => panelRef.current?.focus(), 20);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      if (restoreRef.current && typeof restoreRef.current.focus === 'function') {
        restoreRef.current.focus();
      }
    };
  }, [open]);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose?.();
      return;
    }

    if (event.key !== 'Tab' || !panelRef.current) return;

    const focusable = Array.from(panelRef.current.querySelectorAll(FOCUSABLE)).filter(
      (element) => element.offsetParent !== null || element === document.activeElement
    );
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      event.preventDefault();
      last.focus();
    }
  };

  const offset = side === 'bottom' ? '100%' : side === 'left' ? '-100%' : '100%';
  const hiddenState = reduceMotion
    ? { opacity: 0 }
    : side === 'bottom'
      ? { y: offset }
      : { x: offset };
  const visibleState = reduceMotion
    ? { opacity: 1 }
    : side === 'bottom'
      ? { y: 0 }
      : { x: 0 };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100]">
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />

          <motion.aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
            onKeyDown={handleKeyDown}
            initial={hiddenState}
            animate={visibleState}
            exit={hiddenState}
            transition={reduceMotion ? { duration: 0.15 } : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'absolute flex flex-col border-line bg-surface shadow-lift outline-none',
              PANELS[side] || PANELS.right,
              className
            )}
          >
            <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
              {title ? (
                <h2 id={titleId} className="text-sm font-semibold uppercase tracking-[0.16em] text-ink">
                  {title}
                </h2>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="grid h-9 w-9 place-items-center rounded-full text-muted transition hover:bg-ink/[0.06] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <FiX aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>

            {footer && <div className="border-t border-line px-5 py-4">{footer}</div>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default Drawer;

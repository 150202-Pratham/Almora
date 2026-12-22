import { forwardRef, useId, useState } from 'react';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import { cn } from '../../lib/cn';

/**
 * Labelled input with optional leading icon, hint/error messaging and a
 * built-in show/hide control for password fields.
 */
const Input = forwardRef(function Input(
  { label, hint, error, icon, id, type = 'text', className, containerClassName, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;
  const [revealed, setRevealed] = useState(false);

  const isPassword = type === 'password';
  const inputType = isPassword && revealed ? 'text' : type;

  const describedBy =
    [error ? `${inputId}-error` : null, hint ? `${inputId}-hint` : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div className={cn('w-full', containerClassName)}>
      {label && (
        <label htmlFor={inputId} className="mb-2 block text-[13px] font-semibold tracking-tight text-ink">
          {label}
        </label>
      )}

      <div className="relative">
        {icon && (
          <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">
            {icon}
          </span>
        )}

        <input
          ref={ref}
          id={inputId}
          type={inputType}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-12 w-full rounded-xl border bg-surface text-sm text-ink outline-none transition',
            'placeholder:text-muted/70 focus:ring-4',
            icon ? 'pl-11' : 'px-4',
            isPassword ? 'pr-12 pl-4' : !icon && 'pr-4',
            error
              ? 'border-danger/70 focus:border-danger focus:ring-danger/15'
              : 'border-line hover:border-ink/20 focus:border-accent focus:ring-accent/15',
            className
          )}
          {...props}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
            className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted transition hover:bg-ink/[0.05] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            {revealed ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
          </button>
        )}
      </div>

      {error ? (
        <p id={`${inputId}-error`} role="alert" className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default Input;

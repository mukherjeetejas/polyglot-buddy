import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import clsx from 'clsx';

type Variant = 'primary' | 'secondary' | 'ghost' | 'ink' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const base =
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-sans font-bold tracking-[-0.005em] ' +
  'transition-[transform,background-color,box-shadow,color,border-color] duration-200 ease-wortweg ' +
  'disabled:cursor-not-allowed disabled:opacity-45 active:translate-y-[1px]';

const variants: Record<Variant, string> = {
  primary:
    'bg-signal-ink text-on-signal shadow-[0_1px_0_rgba(0,0,0,.06),0_10px_22px_-12px_var(--signal)] hover:brightness-[1.06] hover:shadow-[0_1px_0_rgba(0,0,0,.06),0_14px_26px_-12px_var(--signal)]',
  secondary: 'bg-card text-ink border border-rule hover:border-ink-3 shadow-card',
  ghost: 'bg-transparent text-ink-2 hover:bg-paper-2 hover:text-ink',
  ink: 'bg-ink text-paper hover:opacity-90',
  danger: 'bg-transparent text-die-ink border border-rule hover:border-die',
};

const sizes: Record<Size, string> = {
  sm: 'min-h-[40px] rounded-[12px] px-3.5 text-[13px]',
  md: 'min-h-[44px] rounded-[12px] px-5 text-[14px]',
  lg: 'min-h-[54px] rounded-[14px] px-7 text-[16px]',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, iconRight, loading, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(base, variants[variant], sizes[size], className)}
      {...rest}
    >
      {loading ? <Dots /> : icon}
      {children}
      {iconRight}
    </button>
  );
});

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  className,
  children,
  ...rest
}: LinkProps & { variant?: Variant; size?: Size; icon?: ReactNode; iconRight?: ReactNode }) {
  return (
    <Link className={clsx(base, variants[variant], sizes[size], className)} {...rest}>
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}

function Dots() {
  return (
    <span className="inline-flex gap-1" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-pulse rounded-full bg-current"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </span>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={clsx(
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors duration-200 hover:bg-paper-2 hover:text-ink disabled:opacity-40',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

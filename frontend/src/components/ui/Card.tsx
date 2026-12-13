import type { HTMLAttributes, ReactNode } from 'react';
import clsx from 'clsx';

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx('card', className)} {...rest}>
      {children}
    </div>
  );
}

/** "Schwache Wörter · words to revisit": German heading with an English subtitle. */
export function SectionHeading({
  de,
  en,
  action,
  as: Tag = 'h2',
  className,
  id,
}: {
  de: string;
  en?: string;
  action?: ReactNode;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
  id?: string;
}) {
  return (
    <div className={clsx('flex items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <Tag id={id} lang="de" className={clsx(Tag === 'h1' ? 'text-[34px] sm:text-[44px]' : 'text-[21px]', 'text-ink')}>
          {de}
        </Tag>
        {en && <p className="smallcaps mt-1.5">{en}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PageHeader({ de, en, children }: { de: string; en: string; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 border-b border-rule pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="smallcaps mb-2">{en}</p>
        <h1 lang="de" className="display text-[40px] text-ink sm:text-[52px]">
          {de}
        </h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="num inline-flex min-w-[22px] items-center justify-center rounded-[6px] border border-rule bg-paper px-1.5 py-[1px] font-sans text-[11px] font-bold text-ink-2 shadow-[0_1px_0_var(--rule)]">
      {children}
    </kbd>
  );
}

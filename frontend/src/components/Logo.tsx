import clsx from 'clsx';

export function RailGlyph({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d="M5 22 C 10 22, 11 10, 16 10 S 22 22, 27 22" fill="none" stroke="var(--signal)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="5" cy="22" r="3.2" fill="var(--ink)" />
      <circle cx="16" cy="10" r="3.2" fill="var(--ink)" />
      <circle cx="27" cy="22" r="3.2" fill="var(--senf)" />
    </svg>
  );
}

export function Wordmark({ className, size = 'md' }: { className?: string; size?: 'md' | 'lg' }) {
  return (
    <span className={clsx('inline-flex items-center gap-2 text-ink', className)}>
      <RailGlyph size={size === 'lg' ? 32 : 26} />
      <span
        className={clsx('font-display font-semibold tracking-[-0.02em]', size === 'lg' ? 'text-[28px]' : 'text-[23px]')}
        style={{ fontVariationSettings: "'SOFT' 50, 'opsz' 72" }}
      >
        Wortweg
      </span>
    </span>
  );
}

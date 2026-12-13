import clsx from 'clsx';
import { Play, Snail, Volume2 } from 'lucide-react';
import { useSpeaker } from '@/lib/hooks';

/** ▶ and ▶ slow buttons for a German text. Hidden when speech is unsupported. */
export function PlayButtons({
  text,
  label,
  size = 'md',
  showSlow = true,
  className,
}: {
  text: string;
  label?: string;
  size?: 'sm' | 'md';
  showSlow?: boolean;
  className?: string;
}) {
  const { say, supported, speaking } = useSpeaker();
  if (!supported) return null;
  const what = label ?? text;
  const btn =
    'inline-flex items-center justify-center gap-1.5 rounded-full border border-rule bg-card font-bold text-ink-2 transition-colors duration-200 hover:border-ink-3 hover:text-ink';
  const dims = size === 'sm' ? 'h-10 min-w-[40px] px-3 text-[12px]' : 'h-11 min-w-[44px] px-4 text-[13px]';
  return (
    <span className={clsx('inline-flex items-center gap-2', className)}>
      <button
        type="button"
        className={clsx(btn, dims, speaking && 'border-signal text-signal')}
        aria-label={`Play pronunciation of ${what}`}
        onClick={() => void say(text)}
      >
        <Play size={size === 'sm' ? 13 : 15} fill="currentColor" aria-hidden />
        <span>Play</span>
      </button>
      {showSlow && (
        <button
          type="button"
          className={clsx(btn, dims)}
          aria-label={`Play ${what} slowly`}
          onClick={() => void say(text, { slow: true })}
        >
          <Snail size={size === 'sm' ? 14 : 16} aria-hidden />
          <span>Slow</span>
        </button>
      )}
    </span>
  );
}

export function SpeakIcon({ text, label, className }: { text: string; label?: string; className?: string }) {
  const { say, supported } = useSpeaker();
  if (!supported) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void say(text);
      }}
      aria-label={`Play pronunciation of ${label ?? text}`}
      className={clsx(
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-paper-2 hover:text-signal',
        className,
      )}
    >
      <Volume2 size={18} aria-hidden />
    </button>
  );
}

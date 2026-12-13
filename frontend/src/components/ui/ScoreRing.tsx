import { motion } from 'framer-motion';
import { scoreColor } from '@/lib/format';
import { useCountUp, usePrefersReducedMotion } from '@/lib/hooks';
import { EASE } from '@/lib/motion';

/** Score as a large tabular number inside a ring (colored by score band). */
export function ScoreRing({
  score,
  size = 140,
  stroke = 10,
  label = 'Score',
  animate = true,
}: {
  score: number;
  size?: number;
  stroke?: number;
  label?: string;
  animate?: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const shown = useCountUp(score, 900, animate);
  const color = scoreColor(score);
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${score} out of 100`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--paper-2)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: animate && !reduced ? c : c * (1 - score / 100) }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(100, score)) / 100) }}
          transition={{ duration: 0.9, ease: EASE }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center" aria-hidden>
        <div className="text-center">
          <div className="num font-sans font-bold leading-none text-ink" style={{ fontSize: size * 0.3 }}>
            {animate ? shown : score}
          </div>
          <div className="smallcaps mt-1" style={{ fontSize: Math.max(9, size * 0.075) }}>
            {label}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Horizontal bar (skills, rubric criteria). */
export function Bar({ value, max = 100, color, label, height = 8 }: { value: number; max?: number; color?: string; label: string; height?: number }) {
  const p = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={max}
      className="w-full overflow-hidden rounded-full bg-paper-2"
      style={{ height }}
    >
      <motion.div
        className="h-full rounded-full"
        style={{ background: color ?? scoreColor((p * 100) | 0) }}
        initial={{ width: 0 }}
        animate={{ width: `${p * 100}%` }}
        transition={{ duration: 0.6, ease: EASE }}
      />
    </div>
  );
}

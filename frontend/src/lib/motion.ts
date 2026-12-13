import type { Transition, Variants } from 'framer-motion';

export const EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

export const t = (duration = 0.22, delay = 0): Transition => ({ duration, delay, ease: EASE });

/** Page transitions: fade + 8px rise. */
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: t(0.24) },
  exit: { opacity: 0, y: -4, transition: t(0.15) },
};

export const stagger = (step = 0.04): Variants => ({
  animate: { transition: { staggerChildren: step } },
});

export const riseItem: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: t(0.22) },
};

/** SVG line-draw (pathLength) as variants; framer's typed targets reject pathLength on some SVG elements. */
// framer-motion 11's TargetAndTransition types mis-type pathLength under @types/react 18.3; runtime is fine.
export const drawVariants = {
  hidden: { pathLength: 0 },
  shown: { pathLength: 1 },
} as unknown as Variants;

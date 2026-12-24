import type { Config } from 'tailwindcss';

const v = (name: string) => `var(--${name})`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        paper: v('paper'),
        'paper-2': v('paper-2'),
        card: v('card'),
        ink: v('ink'),
        'ink-2': v('ink-2'),
        'ink-3': v('ink-3'),
        'ink-3-text': v('ink-3-text'),
        rule: v('rule'),
        signal: v('signal'),
        'signal-ink': v('signal-ink'),
        'senf-ink': v('senf-ink'),
        'die-ink': v('die-ink'),
        'der-ink': v('der-ink'),
        'das-ink': v('das-ink'),
        'line-easy-ink': v('line-easy-ink'),
        'line-medium-ink': v('line-medium-ink'),
        senf: v('senf'),
        tanne: v('tanne'),
        'line-easy': v('line-easy'),
        'line-medium': v('line-medium'),
        'line-hard': v('line-hard'),
        der: v('der'),
        die: v('die'),
        das: v('das'),
        'on-signal': v('on-signal'),
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
        ipa: ['"Noto Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: v('radius'),
        lg: v('radius-lg'),
        xl: v('radius-lg'),
      },
      boxShadow: {
        card: v('shadow'),
        lift: v('shadow-lift'),
      },
      maxWidth: {
        content: '1120px',
      },
      transitionTimingFunction: {
        wortweg: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
    },
  },
  plugins: [],
} satisfies Config;

import { useEffect } from 'react';
import { useAuth } from '@/store/auth';
import type { Settings } from '@/types/api';

const KEY = 'wortweg.theme';

export function applyTheme(pref: Settings['theme']) {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#14130F' : '#F6F1E7');
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* ignore */
  }
}

/** Keeps <html data-theme> in sync with the user's setting (system / light / dark). */
export function useThemeSync() {
  const pref = useAuth((s) => s.user?.settings.theme);
  useEffect(() => {
    const p = pref ?? ((localStorage.getItem(KEY) as Settings['theme'] | null) || 'system');
    applyTheme(p);
    if (p !== 'system' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    mql.addEventListener('change', on);
    return () => mql.removeEventListener('change', on);
  }, [pref]);
}

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useAuth } from '@/store/auth';
import { isGermanVoice, isSpeechSupported, loadVoices, SLOW_FACTOR, speak, stopSpeaking } from './speech';

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener('change', cb);
      return () => mql.removeEventListener('change', cb);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}

export const useIsDesktop = () => useMediaQuery('(min-width: 768px)');

export function usePrefersReducedMotion(): boolean {
  return useReducedMotion() ?? false;
}

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export interface HotkeyOptions {
  /** Fire even when focus is inside a text field. */
  allowInInputs?: boolean;
  enabled?: boolean;
}

/** Global keydown handler. `match` receives the event and returns true to handle it. */
export function useHotkey(match: (e: KeyboardEvent) => boolean, handler: (e: KeyboardEvent) => void, opts: HotkeyOptions = {}) {
  const ref = useRef({ match, handler, opts });
  ref.current = { match, handler, opts };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { match: m, handler: h, opts: o } = ref.current;
      if (o.enabled === false) return;
      if (!o.allowInInputs && isTypingTarget(e.target)) return;
      if (e.defaultPrevented) return;
      if (m(e)) {
        e.preventDefault();
        h(e);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export type VoiceStatus = 'checking' | 'ok' | 'missing' | 'unsupported';

export function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [status, setStatus] = useState<VoiceStatus>(isSpeechSupported() ? 'checking' : 'unsupported');
  useEffect(() => {
    if (!isSpeechSupported()) return;
    let alive = true;
    const update = (list: SpeechSynthesisVoice[]) => {
      if (!alive) return;
      setVoices(list);
      setStatus(list.some(isGermanVoice) ? 'ok' : 'missing');
    };
    void loadVoices().then(update);
    const onChange = () => update(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener?.('voiceschanged', onChange);
    return () => {
      alive = false;
      window.speechSynthesis.removeEventListener?.('voiceschanged', onChange);
    };
  }, []);
  return { voices, status };
}

/** speak() bound to the user's speech settings. */
export function useSpeaker() {
  const settings = useAuth((s) => s.user?.settings);
  const rate = settings?.speechRate ?? 0.9;
  const voiceName = settings?.voiceName ?? null;
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => stopSpeaking(), []);
  const say = useCallback(
    (text: string, opts: { slow?: boolean; rate?: number } = {}) => {
      const base = opts.rate ?? rate;
      return speak(text, {
        rate: opts.slow ? base * SLOW_FACTOR : base,
        voiceName,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
    },
    [rate, voiceName],
  );
  return { say, speaking, supported: isSpeechSupported(), rate };
}

/** Animates a number from 0 → target (respecting reduced motion). */
export function useCountUp(target: number, durationMs = 900, start = true): number {
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(reduced ? target : 0);
  useEffect(() => {
    if (!start) return;
    if (reduced) {
      setValue(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, start, reduced]);
  return value;
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Wortweg` : 'Wortweg';
  }, [title]);
}

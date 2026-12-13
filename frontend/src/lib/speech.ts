/**
 * Browser speech helpers: text-to-speech (speechSynthesis, de-DE) and the optional
 * "Say it" speech recognition. Everything is feature-detected.
 */

export const GERMAN_LANG = 'de-DE';
const PREFERRED_NAME_HINTS = ['google', 'microsoft', 'anna', 'helena'];

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

let voicesPromise: Promise<SpeechSynthesisVoice[]> | null = null;

/** Resolves with the voice list, waiting for the async `voiceschanged` event if needed. */
export function loadVoices(timeoutMs = 2500): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  if (voicesPromise) return voicesPromise;
  voicesPromise = new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', finish);
      const list = synth.getVoices();
      if (!list.length) voicesPromise = null; // allow a later retry
      resolve(list);
    };
    synth.addEventListener?.('voiceschanged', finish);
    setTimeout(finish, timeoutMs);
  });
  return voicesPromise;
}

export function isGermanVoice(v: Pick<SpeechSynthesisVoice, 'lang'>): boolean {
  return v.lang.toLowerCase().replace('_', '-').startsWith('de');
}

export function germanVoices<T extends Pick<SpeechSynthesisVoice, 'lang' | 'name'>>(voices: T[]): T[] {
  return voices.filter(isGermanVoice);
}

function voiceRank(v: Pick<SpeechSynthesisVoice, 'lang' | 'name' | 'localService'>): number {
  const name = v.name.toLowerCase();
  let score = 0;
  const hint = PREFERRED_NAME_HINTS.findIndex((h) => name.includes(h));
  if (hint >= 0) score += 100 - hint * 10;
  if (v.lang.replace('_', '-') === GERMAN_LANG) score += 20;
  if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 15;
  return score;
}

/**
 * Picks the user's chosen voice by name, else the best available German voice
 * (preferring names with Google, Microsoft, Anna, Helena; then exact de-DE).
 */
export function pickVoice<T extends Pick<SpeechSynthesisVoice, 'lang' | 'name' | 'localService'>>(
  voices: T[],
  preferredName?: string | null,
): T | null {
  if (preferredName) {
    const chosen = voices.find((v) => v.name === preferredName);
    if (chosen) return chosen;
  }
  const german = germanVoices(voices);
  if (!german.length) return null;
  return [...german].sort((a, b) => voiceRank(b) - voiceRank(a))[0];
}

export interface SpeakOptions {
  rate?: number;
  voiceName?: string | null;
  onStart?: () => void;
  onEnd?: () => void;
}

/** Speaks German text. Cancels anything currently speaking. Resolves when done. */
export async function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  if (!isSpeechSupported() || !text.trim()) return;
  const synth = window.speechSynthesis;
  const voices = await loadVoices();
  synth.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = GERMAN_LANG;
    u.rate = clampRate(opts.rate ?? 1);
    const voice = pickVoice(voices, opts.voiceName);
    if (voice) u.voice = voice;
    u.onstart = () => opts.onStart?.();
    const done = () => {
      opts.onEnd?.();
      resolve();
    };
    u.onend = done;
    u.onerror = done;
    synth.speak(u);
  });
}

export function stopSpeaking() {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}

export function clampRate(rate: number): number {
  return Math.min(2, Math.max(0.3, rate));
}

/** Slow mode plays at 0.75× the user's rate. */
export const SLOW_FACTOR = 0.75;

// ---------- Speech recognition ("Say it") ----------

interface RecognitionResultLike {
  0: { transcript: string; confidence: number };
  isFinal: boolean;
}
interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<RecognitionResultLike> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => RecognitionLike;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isRecognitionSupported(): boolean {
  return recognitionCtor() !== null;
}

export interface ListenHandle {
  stop: () => void;
}

export interface ListenOptions {
  onInterim?: (transcript: string) => void;
  onResult: (transcript: string, confidence: number) => void;
  onError?: (error: string) => void;
  onEnd?: () => void;
}

/** Starts German speech recognition. Returns null if unsupported. */
export function listen(opts: ListenOptions): ListenHandle | null {
  const Ctor = recognitionCtor();
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = GERMAN_LANG;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  rec.continuous = false;
  rec.onresult = (e) => {
    const results = Array.from(e.results);
    const last = results[results.length - 1];
    if (!last) return;
    if (last.isFinal) opts.onResult(last[0].transcript, last[0].confidence);
    else opts.onInterim?.(last[0].transcript);
  };
  rec.onerror = (e) => opts.onError?.(e.error);
  rec.onend = () => opts.onEnd?.();
  try {
    rec.start();
  } catch {
    opts.onError?.('start-failed');
    return null;
  }
  return { stop: () => rec.stop() };
}

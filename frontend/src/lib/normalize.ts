/**
 * DISPLAY HELPERS ONLY. Correctness always comes from the server.
 * Used for: ticking off required words while typing, word counts, matching
 * tappable words in reading passages, and the "Say it" match hint.
 */
import type { Word } from '@/types/api';

/** trim, collapse spaces, lowercase, strip .,!?;:"' (mirrors 06 §4 for display purposes) */
export function normalize(s: string): string {
  return s
    .trim()
    .replace(/[.,!?;:"'„“”‚‘’«»]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function foldUmlauts(s: string): string {
  return s
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue');
}

export function looseKey(s: string): string {
  return foldUmlauts(normalize(s));
}

/** Words as the writing grader sees them: whitespace-separated tokens with letters/digits. */
export function countWords(text: string): number {
  return text
    .split(/\s+/)
    .filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

export function countSentences(text: string): number {
  return text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}]/u.test(s)).length;
}

/** Splits text into word and non-word runs, keeping everything (for rendering). */
export function tokenize(text: string): { text: string; isWord: boolean }[] {
  const out: { text: string; isWord: boolean }[] = [];
  const re = /[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ text: text.slice(last, i), isWord: false });
    out.push({ text: m[0], isWord: true });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), isWord: false });
  return out;
}

/** Optional `forms` (present in seed data; not in the public contract, see OPEN_ISSUES). */
type MaybeForms = Word & { forms?: unknown };
function extraForms(w: Word): string[] {
  const f = (w as MaybeForms).forms;
  return Array.isArray(f) ? f.filter((x): x is string => typeof x === 'string') : [];
}

const VERB_ENDINGS = ['e', 'st', 't', 'en', 'et', 'est', 'te', 'test', 'ten', 'tet'];

/** Surface forms we can confidently derive for a word (lowercase, umlaut-folded). */
export function surfaceForms(w: Word): string[] {
  const forms = new Set<string>();
  const add = (s: string | null | undefined) => {
    if (!s) return;
    const k = looseKey(s.replace(/^(der|die|das)\s+/i, ''));
    if (k && !k.includes(' ')) forms.add(k);
  };
  add(w.lemma);
  add(w.plural);
  for (const f of extraForms(w)) add(f);
  if (w.partOfSpeech.toUpperCase() === 'VERB' && !w.lemma.includes(' ')) {
    const lemma = looseKey(w.lemma);
    const stem = lemma.replace(/(en|n)$/, '');
    if (stem.length >= 3) for (const e of VERB_ENDINGS) forms.add(stem + e);
  }
  if (w.partOfSpeech.toUpperCase() === 'ADJECTIVE') {
    const base = looseKey(w.lemma);
    for (const e of ['e', 'en', 'er', 'es', 'em']) forms.add(base + e);
  }
  return [...forms];
}

/** Map from surface form → word, for tappable reading passages. */
export function buildFormIndex(words: Word[]): Map<string, Word> {
  const idx = new Map<string, Word>();
  // Longer lemmas first so specific words win over short ambiguous ones.
  for (const w of [...words].sort((a, b) => b.lemma.length - a.lemma.length)) {
    for (const f of surfaceForms(w)) if (!idx.has(f)) idx.set(f, w);
  }
  return idx;
}

export function lookupToken(idx: Map<string, Word>, token: string): Word | undefined {
  return idx.get(looseKey(token));
}

/** Whether a required word appears in the text (lemma or known forms; case-insensitive, umlaut-folded). */
export function containsWord(text: string, lemma: string, word?: Word): boolean {
  const tokens = new Set(
    tokenize(text)
      .filter((t) => t.isWord)
      .map((t) => looseKey(t.text)),
  );
  const candidates = word ? surfaceForms(word) : [looseKey(lemma)];
  if (!word) {
    const l = looseKey(lemma);
    const stem = l.replace(/(en|n)$/, '');
    if (stem !== l && stem.length >= 3) for (const e of VERB_ENDINGS) candidates.push(stem + e);
  }
  // Multi-word lemmas (e.g. "es gibt"): check as a phrase.
  if (lemma.trim().includes(' ')) return looseKey(text).includes(looseKey(lemma));
  return candidates.some((c) => tokens.has(c));
}

/** Insert text at the cursor of an input/textarea, returning the new value and caret. */
export function insertAtCursor(
  value: string,
  selectionStart: number | null,
  selectionEnd: number | null,
  insert: string,
): { value: string; caret: number } {
  const start = selectionStart ?? value.length;
  const end = selectionEnd ?? start;
  return { value: value.slice(0, start) + insert + value.slice(end), caret: start + insert.length };
}

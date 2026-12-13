/**
 * A small, in-browser implementation of docs/specs/06-learning-engine.md used ONLY by the
 * MSW mock backend. The real rules live in the Spring Boot backend.
 */
import type { VocabMode, WordStatus, ItemResult, RubricCriterion, AiIssue } from '@/types/api';

export interface SeedWord {
  id: string;
  level: 'EASY' | 'MEDIUM' | 'HARD';
  theme: string;
  lemma: string;
  article: 'der' | 'die' | 'das' | null;
  partOfSpeech: string;
  plural: string | null;
  forms: string[];
  translation: string;
  altTranslations: string[];
  ipa: string;
  pronunciationHint: string;
  exampleDe: string;
  exampleEn: string;
  introducedOnDay: number;
}

export interface HistoryEntry {
  at: string;
  correct: boolean;
  almost: boolean;
  mode: VocabMode;
}

export const INTERVALS_MS = [0, 10 * 60e3, 864e5, 2 * 864e5, 4 * 864e5, 8 * 864e5, 16 * 864e5];

// ---------- normalize / answer checking (§4) ----------
export function norm(s: string): string {
  return s.trim().replace(/\s+/g, ' ').toLowerCase().replace(/[.,!?;:"'„“”]/g, '').trim();
}
export function fold(s: string): string {
  return s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
}
export function levenshtein<T>(a: ArrayLike<T>, b: ArrayLike<T>): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[n];
}

export interface CheckResult {
  correct: boolean;
  almost: boolean;
  expected: string;
  note?: string;
}

export function checkVocab(w: SeedWord, mode: VocabMode, answer: string): CheckResult {
  if (mode === 'ARTICLE') {
    const expected = w.article ?? '';
    return { correct: norm(answer) === expected, almost: false, expected: `${expected} ${w.lemma}` };
  }
  if (mode === 'DE_TO_EN_CHOICE') {
    return { correct: answer.trim() === w.translation, almost: false, expected: w.translation };
  }
  const target = w.article ? `${w.article} ${w.lemma}` : w.lemma;
  const a = norm(answer);
  const t = norm(target);
  if (a === t) return { correct: true, almost: false, expected: target };
  if (fold(a) === fold(t)) return { correct: true, almost: true, expected: target, note: 'Use ä/ö/ü/ß' };
  if (w.article) {
    const lemmaOnly = norm(w.lemma);
    const parts = a.split(' ');
    const typedLemma = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
    if (fold(typedLemma) === fold(lemmaOnly) || levenshtein(typedLemma, lemmaOnly) <= 1) {
      return { correct: false, almost: false, expected: target, note: `Article: ${w.article}` };
    }
  }
  if (t.length > 4 && levenshtein(fold(a), fold(t)) === 1) {
    return { correct: true, almost: true, expected: target, note: 'Watch the spelling' };
  }
  return { correct: false, almost: false, expected: target };
}

// ---------- Leitner + weak words (§1–2) ----------
export interface WP {
  wordId: string;
  box: number;
  dueAt: string;
  history: HistoryEntry[]; // newest first, max 10
  consecutiveWrong: number;
  introducedAt: string;
  timesSeen: number;
  timesCorrect: number;
  mastered: boolean;
}

const W5 = [1.0, 0.8, 0.6, 0.4, 0.2];
export function recentAccuracy(h: HistoryEntry[]): number | null {
  const last = h.slice(0, 5);
  if (!last.length) return null;
  let num = 0;
  let den = 0;
  last.forEach((e, i) => {
    num += W5[i] * (e.correct ? (e.almost ? 0.5 : 1) : 0);
    den += W5[i];
  });
  return num / den;
}

export function statusOf(p: WP | undefined): WordStatus {
  if (!p) return 'NOT_INTRODUCED';
  if (p.box >= 6 && p.history.length >= 3 && p.history.slice(0, 3).every((e) => e.correct)) return 'MASTERED';
  if (p.box <= 2) return 'LEARNING';
  return 'REVIEW';
}

export function isWeak(p: WP): boolean {
  const acc = recentAccuracy(p.history);
  return (p.history.length >= 2 && acc !== null && acc < 0.6) || p.consecutiveWrong >= 2;
}
export function weakness(p: WP): number {
  return 1 - (recentAccuracy(p.history) ?? 1) + 0.15 * p.consecutiveWrong;
}

export function applyAnswer(p: WP, correct: boolean, almost: boolean, mode: VocabMode, now: Date): { promoted: boolean } {
  const before = statusOf(p);
  if (correct) {
    p.box = Math.min(p.box + 1, 6);
    p.dueAt = new Date(now.getTime() + INTERVALS_MS[p.box]).toISOString();
    p.consecutiveWrong = 0;
    p.timesCorrect++;
  } else {
    if (before === 'MASTERED') p.box = 4;
    p.box = Math.max(p.box - 2, 1);
    p.dueAt = new Date(now.getTime() + INTERVALS_MS[1]).toISOString();
    p.consecutiveWrong++;
  }
  p.timesSeen++;
  p.history.unshift({ at: now.toISOString(), correct, almost, mode });
  p.history = p.history.slice(0, 10);
  const order: WordStatus[] = ['NOT_INTRODUCED', 'LEARNING', 'REVIEW', 'MASTERED'];
  return { promoted: order.indexOf(statusOf(p)) > order.indexOf(before) };
}

// ---------- Exercise graders (§5) ----------
function tokens(s: string): string[] {
  return norm(s).split(' ').filter(Boolean);
}
export function dictationScore(given: string, accepted: string[]): number {
  let best = 0;
  for (const exp of accepted) {
    const g = tokens(given);
    const e = tokens(exp);
    let score = Math.max(0, 1 - levenshtein(g, e) / Math.max(e.length, 1));
    if (fold(g.join(' ')) === fold(e.join(' '))) score = Math.max(score, 0.9);
    best = Math.max(best, score);
  }
  return best;
}

const EN_STOP = new Set(['the', 'and', 'is', 'i', 'you', 'are', 'my', 'of', 'to', 'it', 'this', 'that', 'with', 'have', 'a', 'in', 'on', 'what', 'hello', 'name', 'from']);

export function writingRubric(
  text: string,
  cfg: { minWords: number; maxWords: number; minSentences: number; required: SeedWord[] },
): { criteria: RubricCriterion[]; score: number } {
  const wordsArr = text.split(/\s+/).filter((t) => /\p{L}/u.test(t));
  const n = wordsArr.length;
  const length = n >= cfg.minWords && n <= cfg.maxWords ? 20 : n < cfg.minWords ? Math.round(20 * (n / cfg.minWords)) : 10;
  const toks = wordsArr.map((t) => fold(norm(t)));
  const found = cfg.required.filter((w) => [w.lemma, ...w.forms].some((f) => toks.includes(fold(norm(f)))));
  const req = Math.round(30 * (cfg.required.length ? found.length / cfg.required.length : 1));
  const sentences = text.split(/[.!?]+/).filter((s) => /\p{L}/u.test(s)).length;
  const sent = sentences >= cfg.minSentences ? 15 : Math.round(15 * (sentences / Math.max(1, cfg.minSentences)));
  const germanShare = n ? toks.filter((t) => !EN_STOP.has(t)).length / n : 0;
  const german = germanShare >= 0.95 ? 15 : germanShare <= 0.6 ? 0 : Math.round(15 * ((germanShare - 0.6) / 0.35));
  const nouns = found.filter((w) => w.partOfSpeech === 'NOUN');
  const capOk = nouns.filter((w) => wordsArr.some((t) => t.replace(/[^\p{L}]/gu, '') === w.lemma));
  const caps = nouns.length ? Math.round(20 * (capOk.length / nouns.length)) : 20;
  const criteria: RubricCriterion[] = [
    { key: 'length', label: 'Length', score: length, max: 20, comment: `${n} words (aim for ${cfg.minWords}–${cfg.maxWords}).` },
    { key: 'requiredWords', label: 'Required words', score: req, max: 30, comment: `${found.length} of ${cfg.required.length} required words used.` },
    { key: 'sentences', label: 'Sentences', score: sent, max: 15, comment: `${sentences} sentence${sentences === 1 ? '' : 's'} (at least ${cfg.minSentences}).` },
    { key: 'germanness', label: 'German throughout', score: german, max: 15, comment: german >= 13 ? 'Nicely all in German.' : 'Some English words slipped in.' },
    { key: 'capitalisation', label: 'Capitalised nouns', score: caps, max: 20, comment: caps === 20 ? 'Nouns are capitalised.' : 'Remember: every German noun starts with a capital letter.' },
  ];
  return { criteria, score: criteria.reduce((s, c) => s + c.score, 0) };
}

/** Pretend AI: flags lowercase sentence starts and lowercase required nouns. */
export function fakeAi(text: string, required: SeedWord[]): { correctedText: string; summary: string; issues: AiIssue[] } {
  const issues: AiIssue[] = [];
  let corrected = text;
  for (const m of text.matchAll(/(^|[.!?]\s+)(\p{Ll}[\p{L}]*)/gu)) {
    const word = m[2];
    const fixed = word[0].toUpperCase() + word.slice(1);
    issues.push({ original: word, correction: fixed, explanation: 'A sentence always starts with a capital letter.', category: 'SPELLING' });
    corrected = corrected.replace(word, fixed);
  }
  for (const w of required.filter((x) => x.partOfSpeech === 'NOUN')) {
    const re = new RegExp(`\\b${w.lemma.toLowerCase()}\\b`);
    if (re.test(text)) {
      issues.push({ original: w.lemma.toLowerCase(), correction: w.lemma, explanation: `Nouns are capitalised in German: ${w.article} ${w.lemma}.`, category: 'GRAMMAR' });
      corrected = corrected.replace(re, w.lemma);
    }
  }
  return {
    correctedText: corrected,
    summary: issues.length ? 'Good message overall. A few capitalisation details to fix.' : 'Very clear and correct for A1. Well done.',
    issues,
  };
}

export type { ItemResult };

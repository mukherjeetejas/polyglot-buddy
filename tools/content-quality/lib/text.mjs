// Text helpers that mirror the backend exactly (com.wortweg.common.GermanText, spec 06 §4–5),
// so answers are grouped the same way the grader sees them.

const PUNCTUATION = /[.,!?;:"'„“”‚‘’«»]/g;

/** trim, collapse spaces, lowercase, remove punctuation. Keeps umlauts. */
export function normalize(s) {
  if (s == null) return '';
  return String(s).replace(PUNCTUATION, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('de-DE').trim();
}

export function foldUmlauts(s) {
  return s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
}

export const tokens = (normalized) => (normalized ? normalized.split(' ') : []);

/** Levenshtein distance over arrays (tokens) or strings (characters). */
export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** The dictation item score from spec 06 §5 (0..1). */
export function dictationScore(given, expected) {
  const g = normalize(given);
  const e = normalize(expected);
  const et = tokens(e);
  let score = Math.max(0, 1 - levenshtein(tokens(g), et) / Math.max(et.length, 1));
  if (g && foldUmlauts(g) === foldUmlauts(e)) score = Math.max(score, 0.9);
  return score;
}

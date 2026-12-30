// Pure analysis core for the content-quality loop (docs/specs/08-content-quality.md).
// Input: content (from content/seed) + raw answer documents (from MongoDB). Output: aggregate findings only.
// Nothing here returns a userId, an email, a name, a single attempt's timestamp or a writing text.

import { dictationScore, normalize } from './text.mjs';

export const DEFAULTS = Object.freeze({
  windowDays: 28,
  minUsers: 8,
  keySuspect: 0.4,
  ambiguous: 0.3,
  hardItem: 0.35,
  dictationVariant: 0.25,
  dictationMinUsers: 3,
  dictationMinSimilarity: 0.5,
  exerciseTooHard: 0.35,
  writingLow: 0.4,
  writingOthers: 0.6,
  wordWeak: 0.5,
  spellingTrap: 0.3,
  resurfaceDelta: 0.1,
  quoteMax: 120,
});

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 };
const TYPING_MODES = new Set(['EN_TO_DE_TYPE', 'LISTEN_TYPE']);
const DAY_MS = 86_400_000;

const r2 = (x) => Math.round(x * 100) / 100;
const pct = (x) => `${Math.round(x * 100)}%`;
const idOf = (o) => String(o.id ?? o._id);

/** Exercise id → { exercise, items: [{ id, kind, options?, answerIndex?, accepted?[] }] } */
export function indexExercises(exercises) {
  const map = new Map();
  for (const ex of exercises) {
    let items = [];
    if (ex.type === 'READING') {
      items = ex.reading.questions.map((q) => ({ id: q.id, kind: q.kind, prompt: q.prompt, options: q.options, answerIndex: q.answerIndex }));
    } else if (ex.type === 'LISTENING') {
      items = ex.listening.items.map((it) =>
        it.kind === 'DICTATION'
          ? { id: it.id, kind: 'DICTATION', prompt: it.prompt, accepted: it.acceptedAnswers?.length ? it.acceptedAnswers : [it.segmentText] }
          : { id: it.id, kind: it.kind, prompt: it.prompt, options: it.options, answerIndex: it.answerIndex },
      );
    }
    map.set(ex.id, { exercise: ex, items });
  }
  return map;
}

/** Latest fixedAt (ms) per exercise, from reviewed.json entries whose key targets that exercise. */
function fixedAtByExercise(reviewed) {
  const out = new Map();
  for (const [key, v] of Object.entries(reviewed ?? {})) {
    if (v?.decision !== 'FIX' || !v.fixedAt) continue;
    const target = key.slice(key.indexOf(':') + 1);
    const exId = target.split('/')[0];
    const t = Date.parse(v.fixedAt);
    if (!Number.isNaN(t)) out.set(exId, Math.max(out.get(exId) ?? 0, t));
  }
  return out;
}

/** First attempt per (user, exercise) inside the window and after the exercise's latest fix. */
export function firstAttempts(attempts, { now, windowDays, reviewed }) {
  const from = now.getTime() - windowDays * DAY_MS;
  const fixed = fixedAtByExercise(reviewed);
  const sorted = [...attempts].sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
  const seen = new Set();
  const out = [];
  for (const a of sorted) {
    const t = new Date(a.submittedAt).getTime();
    if (t < from || t < (fixed.get(a.exerciseId) ?? 0)) continue;
    const k = `${a.userId}|${a.exerciseId}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a);
  }
  return out;
}

function itemResult(attempt, itemId) {
  return (attempt.itemResults ?? []).find((r) => idOf(r) === itemId);
}

/** The option index a user picked, from the stored answers, falling back to the graded "given" text. */
function pickedIndex(attempt, item) {
  const raw = attempt.answers?.choices?.[item.id] ?? attempt.answers?.responses?.[item.id];
  if (typeof raw === 'number' && Number.isInteger(raw)) return raw;
  if (typeof raw === 'string' && /^\d+$/.test(raw)) return Number(raw);
  const given = itemResult(attempt, item.id)?.given;
  const i = given == null ? -1 : item.options.indexOf(given);
  return i >= 0 ? i : null;
}

function typedAnswer(attempt, item) {
  const raw = attempt.answers?.responses?.[item.id];
  if (typeof raw === 'string') return raw;
  return itemResult(attempt, item.id)?.given ?? '';
}

/** Is the word weak for this user (spec 06 §2)? */
const isWeak = (p) => (p.timesSeen >= 2 && p.recentAccuracy < 0.6) || (p.consecutiveWrong ?? 0) >= 2;

/**
 * @param {object} input
 * @param {object[]} input.exercises  seed exercises
 * @param {object[]} input.words      seed words
 * @param {object[]} input.attempts   exercise_attempts documents
 * @param {object[]} input.wordProgress word_progress documents
 * @param {object}   [input.reviewed] reviewed.json content
 * @param {Date}     [input.now]
 * @param {object}   [input.config]   overrides for DEFAULTS
 */
export function analyze({ exercises, words, attempts, wordProgress, reviewed = {}, now = new Date(), config = {} }) {
  const cfg = { ...DEFAULTS, ...config };
  const exIndex = indexExercises(exercises);
  const firsts = firstAttempts(attempts, { now, windowDays: cfg.windowDays, reviewed }).filter((a) => exIndex.has(a.exerciseId));
  const byExercise = new Map();
  for (const a of firsts) {
    if (!byExercise.has(a.exerciseId)) byExercise.set(a.exerciseId, []);
    byExercise.get(a.exerciseId).push(a);
  }

  const findings = [];
  const add = (f) => findings.push(f);
  let itemsEvaluated = 0;
  let belowGate = 0;

  for (const [exId, list] of byExercise) {
    const { exercise, items } = exIndex.get(exId);
    const n = list.length;
    if (n < cfg.minUsers) {
      belowGate++;
      continue;
    }

    // Exercise level
    const passRate = list.filter((a) => a.passed).length / n;
    if (passRate < cfg.exerciseTooHard) {
      add({
        code: 'EXERCISE_TOO_HARD', severity: 'low', targetType: 'exercise', exerciseId: exId, n, rate: r2(1 - passRate),
        evidence: { passRate: r2(passRate), level: exercise.level, type: exercise.type, meanScore: Math.round(list.reduce((s, a) => s + (a.score ?? 0), 0) / n) },
        summary: `Only ${pct(passRate)} of ${n} learners pass "${exercise.title}" (${exercise.level} ${exercise.type}) on their first try.`,
      });
    }

    // Writing rubric criteria
    if (exercise.type === 'WRITING') {
      const sums = new Map();
      let counted = 0;
      for (const a of list) {
        const crit = a.writingFeedback?.rubric?.criteria;
        if (!crit?.length) continue;
        counted++;
        for (const c of crit) {
          const s = sums.get(c.key) ?? { label: c.label ?? c.key, total: 0, k: 0 };
          s.total += c.max ? c.score / c.max : 0;
          s.k++;
          sums.set(c.key, s);
        }
      }
      if (counted >= cfg.minUsers) {
        const means = [...sums].map(([key, s]) => ({ key, label: s.label, mean: s.total / s.k }));
        for (const c of means) {
          const others = means.filter((o) => o.key !== c.key);
          if (!others.length) continue;
          const othersMean = others.reduce((s, o) => s + o.mean, 0) / others.length;
          if (c.mean < cfg.writingLow && othersMean >= cfg.writingOthers) {
            add({
              code: 'WRITING_CRITERION_LOW', severity: 'low', targetType: 'exercise', exerciseId: exId, targetSuffix: c.key, n: counted, rate: r2(1 - c.mean),
              evidence: { criterion: c.key, label: c.label, mean: r2(c.mean), othersMean: r2(othersMean), means: Object.fromEntries(means.map((m) => [m.key, r2(m.mean)])) },
              summary: `"${c.label}" averages ${pct(c.mean)} on "${exercise.title}" while the other criteria average ${pct(othersMean)}.`,
            });
          }
        }
      }
    }

    // Items
    for (const item of items) {
      const graded = list.filter((a) => itemResult(a, item.id));
      const m = graded.length;
      if (m < cfg.minUsers) continue;
      itemsEvaluated++;
      const correctRate = graded.filter((a) => itemResult(a, item.id).correct).length / m;
      const strong = [];

      if (item.options) {
        const counts = item.options.map(() => 0);
        let unknown = 0;
        for (const a of graded) {
          const i = pickedIndex(a, item);
          if (i == null || i < 0 || i >= counts.length) unknown++;
          else counts[i]++;
        }
        const dist = item.options.map((o, i) => ({ option: o, index: i, picks: counts[i], rate: r2(counts[i] / m), correct: i === item.answerIndex }));
        const wrong = dist.filter((d) => !d.correct).sort((a, b) => b.picks - a.picks);
        const top = wrong[0];
        const correctPicks = counts[item.answerIndex] ?? 0;
        const evidence = { prompt: item.prompt, correctRate: r2(correctRate), distribution: dist, unknown };
        if (top && top.picks / m >= cfg.keySuspect && top.picks > correctPicks) {
          strong.push('KEY_SUSPECT');
          add({
            code: 'KEY_SUSPECT', severity: 'high', targetType: 'item', exerciseId: exId, itemId: item.id, n: m, rate: r2(top.picks / m), evidence,
            summary: `${pct(top.picks / m)} pick "${top.option}" but the key says "${item.options[item.answerIndex]}" (${pct(correctPicks / m)}). Check the answer key.`,
          });
        } else if (top && top.picks / m >= cfg.ambiguous) {
          strong.push('AMBIGUOUS_OPTION');
          add({
            code: 'AMBIGUOUS_OPTION', severity: 'medium', targetType: 'item', exerciseId: exId, itemId: item.id, n: m, rate: r2(top.picks / m), evidence,
            summary: `${pct(top.picks / m)} pick the wrong option "${top.option}". It may be defensible from the text.`,
          });
        }
      }

      if (item.kind === 'DICTATION') {
        const groups = new Map();
        for (const a of graded) {
          if (itemResult(a, item.id).correct) continue;
          const raw = typedAnswer(a, item);
          const key = normalize(raw);
          if (!key) continue;
          const g = groups.get(key) ?? { users: new Set(), raws: new Map() };
          g.users.add(String(a.userId));
          g.raws.set(raw.trim(), (g.raws.get(raw.trim()) ?? 0) + 1);
          groups.set(key, g);
        }
        for (const [, g] of groups) {
          const users = g.users.size;
          const rate = users / m;
          if (users < cfg.dictationMinUsers || rate < cfg.dictationVariant) continue;
          const quote = [...g.raws].sort((a, b) => b[1] - a[1])[0][0].slice(0, cfg.quoteMax);
          const similarity = Math.max(...item.accepted.map((e) => dictationScore(quote, e)));
          if (similarity < cfg.dictationMinSimilarity) continue;
          strong.push('DICTATION_VARIANT');
          add({
            code: 'DICTATION_VARIANT', severity: 'medium', targetType: 'item', exerciseId: exId, itemId: item.id, targetSuffix: normalize(quote).slice(0, 40), n: m, rate: r2(rate),
            evidence: { prompt: item.prompt, accepted: item.accepted, variant: quote, users, similarity: r2(similarity), correctRate: r2(correctRate) },
            summary: `${users} learners (${pct(rate)}) typed "${quote}" for "${item.accepted[0]}". Accept it if it's valid German for the audio.`,
          });
        }
      }

      if (!strong.length && correctRate < cfg.hardItem) {
        add({
          code: 'HARD_ITEM', severity: 'low', targetType: 'item', exerciseId: exId, itemId: item.id, n: m, rate: r2(1 - correctRate),
          evidence: { prompt: item.prompt, correctRate: r2(correctRate), kind: item.kind },
          summary: `Only ${pct(correctRate)} answer "${item.prompt}" correctly.`,
        });
      }
    }
  }

  // Words
  const wordById = new Map(words.map((w) => [w.id, w]));
  const from = now.getTime() - cfg.windowDays * DAY_MS;
  const progressByWord = new Map();
  for (const p of wordProgress) {
    if (!wordById.has(p.wordId) || (p.timesSeen ?? 0) < 3) continue;
    if (p.lastSeenAt && new Date(p.lastSeenAt).getTime() < from) continue;
    if (!progressByWord.has(p.wordId)) progressByWord.set(p.wordId, []);
    progressByWord.get(p.wordId).push(p);
  }
  let wordsEvaluated = 0;
  for (const [wordId, list] of progressByWord) {
    const n = list.length;
    if (n < cfg.minUsers) continue;
    wordsEvaluated++;
    const w = wordById.get(wordId);
    const label = `${w.article ? w.article + ' ' : ''}${w.lemma}`;
    const byMode = {};
    let typing = 0;
    let almost = 0;
    for (const p of list) {
      for (const h of p.history ?? []) {
        const s = (byMode[h.mode] ??= { answers: 0, correct: 0, almost: 0 });
        s.answers++;
        if (h.correct) s.correct++;
        if (h.almost) s.almost++;
        if (TYPING_MODES.has(h.mode)) {
          typing++;
          if (h.almost) almost++;
        }
      }
    }
    const modes = Object.fromEntries(Object.entries(byMode).map(([k, s]) => [k, { answers: s.answers, accuracy: r2(s.correct / s.answers), almostRate: r2(s.almost / s.answers) }]));
    const weakShare = list.filter(isWeak).length / n;
    const meanAccuracy = r2(list.reduce((s, p) => s + (p.recentAccuracy ?? 0), 0) / n);
    if (weakShare >= cfg.wordWeak) {
      add({
        code: 'WORD_WEAK_FOR_MANY', severity: 'medium', targetType: 'word', wordId, n, rate: r2(weakShare),
        evidence: { word: label, translation: w.translation, altTranslations: w.altTranslations ?? [], meanAccuracy, modes },
        summary: `"${label}" (${w.translation}) is a weak word for ${pct(weakShare)} of ${n} learners.`,
      });
    }
    if (typing >= cfg.minUsers && almost / typing >= cfg.spellingTrap) {
      add({
        code: 'WORD_SPELLING_TRAP', severity: 'low', targetType: 'word', wordId, n, rate: r2(almost / typing),
        evidence: { word: label, pronunciationHint: w.pronunciationHint, typingAnswers: typing, almostAnswers: almost, modes },
        summary: `${pct(almost / typing)} of typed answers for "${label}" are near misses (umlaut or one letter off).`,
      });
    }
  }

  // Keys, suppression memory, order
  const out = [];
  for (const f of findings) {
    const target = f.targetType === 'word' ? f.wordId : f.itemId ? `${f.exerciseId}/${f.itemId}` : f.exerciseId;
    const key = `${f.code}:${target}${f.targetSuffix ? `#${f.targetSuffix}` : ''}`;
    delete f.targetSuffix;
    const prev = reviewed[key];
    let status = 'NEW';
    if (prev?.decision === 'NO_CHANGE') {
      if (typeof prev.rate === 'number' && f.rate >= prev.rate + cfg.resurfaceDelta) status = 'RESURFACED';
      else continue;
    } else if (prev?.decision === 'FIX') {
      status = 'AFTER_FIX';
    }
    out.push({ key, status, ...f });
  }
  out.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.rate - a.rate || a.key.localeCompare(b.key));

  const users = new Set(firsts.map((a) => String(a.userId)));
  return {
    window: { days: cfg.windowDays, from: new Date(from).toISOString().slice(0, 10), to: now.toISOString().slice(0, 10) },
    config: cfg,
    totals: {
      attemptsInWindow: attempts.filter((a) => new Date(a.submittedAt).getTime() >= from).length,
      firstAttempts: firsts.length,
      learners: users.size,
      exercisesWithData: byExercise.size,
      exercisesBelowSampleGate: belowGate,
      itemsEvaluated,
      wordsEvaluated,
      suppressed: findings.length - out.length,
    },
    enoughData: itemsEvaluated + wordsEvaluated > 0 || byExercise.size - belowGate > 0,
    findings: out,
  };
}

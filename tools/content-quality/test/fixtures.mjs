// Synthetic answer data with planted problems, built on the real seed content.
// Used by the unit tests and by seed-demo.mjs (which writes it to a separate demo database).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dictationScore } from '../lib/text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SEED = path.join(ROOT, 'content/seed');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const list = (j, k) => (Array.isArray(j) ? j : j[k]);

export function loadSeed() {
  const manifest = readJson(path.join(SEED, 'manifest.json'));
  const exercises = [];
  const words = [];
  for (const f of manifest.files) {
    const j = readJson(path.join(SEED, f));
    if (f.startsWith('exercises/')) exercises.push(...list(j, 'exercises'));
    else if (f.startsWith('words/')) words.push(...list(j, 'words'));
  }
  return { manifest, exercises, words };
}

export const NOW = new Date('2026-12-28T12:00:00Z');
const daysAgo = (d, h = 0) => new Date(NOW.getTime() - d * 86_400_000 - h * 3_600_000);
export const userId = (i) => `u${String(i).padStart(3, '0')}-synthetic`;

/** Build one graded attempt the way the backend stores it. */
function attempt(ex, uid, picks, when) {
  const results = [];
  const answers = ex.type === 'READING' ? { kind: 'READING', choices: {} } : { kind: 'LISTENING', responses: {} };
  const items = ex.type === 'READING' ? ex.reading.questions : ex.listening.items;
  for (const it of items) {
    const pick = picks[it.id] ?? (it.kind === 'DICTATION' ? it.segmentText : it.answerIndex);
    if (it.kind === 'DICTATION') {
      answers.responses[it.id] = pick;
      const s = Math.max(...(it.acceptedAnswers?.length ? it.acceptedAnswers : [it.segmentText]).map((e) => dictationScore(pick, e)));
      results.push({ _id: it.id, correct: s >= 0.85, score: s, given: pick, expected: it.segmentText });
    } else {
      if (ex.type === 'READING') answers.choices[it.id] = pick;
      else answers.responses[it.id] = pick;
      const ok = pick === it.answerIndex;
      results.push({ _id: it.id, correct: ok, score: ok ? 1 : 0, given: it.options[pick], expected: it.options[it.answerIndex] });
    }
  }
  const score = Math.round((100 * results.reduce((s, r) => s + r.score, 0)) / results.length);
  return { userId: uid, exerciseId: ex.id, type: ex.type, level: ex.level, submittedAt: when, answers, score, passed: score >= 70, itemResults: results };
}

/**
 * Planted problems (all on easy content, 10 learners unless noted):
 *  rd-easy-01/q1  KEY_SUSPECT        6 pick option 2, only 3 pick the key
 *  rd-easy-01/q3  AMBIGUOUS_OPTION   4 pick one wrong option
 *  rd-easy-01/q2  healthy            everyone right (no finding)
 *  ls-easy-01/i1  DICTATION_VARIANT  4 type "Ich heiße Ana."
 *  rd-easy-02     EXERCISE_TOO_HARD  everyone fails (all wrong on q1–q3)
 *  rd-easy-03     sample gate        only 5 learners, all wrong (no finding)
 *  noise: retries that are all correct, and an old wave outside the window, must not change anything
 *  wr-easy-01     WRITING_CRITERION_LOW on criterion "required"
 *  w-easy-003     WORD_WEAK_FOR_MANY; w-easy-002 WORD_SPELLING_TRAP; w-easy-001 healthy
 */
export function buildFixture() {
  const { exercises, words, manifest } = loadSeed();
  const ex = Object.fromEntries(exercises.map((e) => [e.id, e]));
  const attempts = [];

  for (let i = 0; i < 10; i++) {
    const uid = userId(i);
    const when = daysAgo(3, i);
    const q1 = i < 6 ? 2 : i < 9 ? 0 : 1;
    const q3correct = ex['rd-easy-01'].reading.questions.find((q) => q.id === 'q3').answerIndex;
    const q3 = i < 4 ? (q3correct + 1) % ex['rd-easy-01'].reading.questions.find((q) => q.id === 'q3').options.length : q3correct;
    attempts.push(attempt(ex['rd-easy-01'], uid, { q1, q3 }, when));
    // retry, all correct: must be ignored (first attempt only)
    attempts.push(attempt(ex['rd-easy-01'], uid, {}, daysAgo(2, i)));

    attempts.push(attempt(ex['ls-easy-01'], uid, i < 4 ? { i1: 'Ich heiße Ana.' } : {}, when));

    const wrong = Object.fromEntries(
      ex['rd-easy-02'].reading.questions.slice(0, 3).map((q) => [q.id, (q.answerIndex + 1) % q.options.length]),
    );
    attempts.push(attempt(ex['rd-easy-02'], uid, wrong, when));

    attempts.push({
      userId: uid, exerciseId: 'wr-easy-01', type: 'WRITING', level: 'EASY', submittedAt: when, answers: { kind: 'WRITING', text: 'Hallo …' },
      score: 72, passed: true, itemResults: [],
      writingFeedback: { rubric: { criteria: [
        { key: 'length', label: 'Length', score: 18, max: 20 },
        { key: 'required', label: 'Required words', score: 4, max: 20 },
        { key: 'german', label: 'German', score: 17, max: 20 },
      ] } },
    });
  }
  // sample gate: 5 learners, all wrong on rd-easy-03
  for (let i = 0; i < 5; i++) {
    const wrong = Object.fromEntries(ex['rd-easy-03'].reading.questions.map((q) => [q.id, (q.answerIndex + 1) % q.options.length]));
    attempts.push(attempt(ex['rd-easy-03'], userId(100 + i), wrong, daysAgo(4, i)));
  }
  // old wave, outside the 28-day window: everyone fails rd-easy-01/q2 (must be ignored)
  for (let i = 0; i < 10; i++) {
    const q = ex['rd-easy-01'].reading.questions.find((x) => x.id === 'q2');
    attempts.push(attempt(ex['rd-easy-01'], userId(200 + i), { q2: (q.answerIndex + 1) % q.options.length }, daysAgo(60, i)));
  }

  const wordProgress = [];
  const hist = (n, f) => Array.from({ length: n }, (_, k) => f(k));
  for (let i = 0; i < 10; i++) {
    const uid = userId(i);
    const seen = daysAgo(1, i);
    // heißen: weak for 7 of 10
    wordProgress.push({
      userId: uid, wordId: 'w-easy-003', timesSeen: 5, lastSeenAt: seen,
      recentAccuracy: i < 7 ? 0.3 : 0.9, consecutiveWrong: i < 7 ? 2 : 0,
      history: hist(5, (k) => ({ mode: k % 2 ? 'DE_TO_EN_CHOICE' : 'EN_TO_DE_TYPE', correct: i >= 7 || k === 4, almost: false })),
    });
    // Tschüss: typed with "u" instead of "ü" → almost, half the typed answers
    wordProgress.push({
      userId: uid, wordId: 'w-easy-002', timesSeen: 4, lastSeenAt: seen, recentAccuracy: 0.8, consecutiveWrong: 0,
      history: hist(4, (k) => ({ mode: 'EN_TO_DE_TYPE', correct: k % 2 === 0, almost: k % 2 === 1 })),
    });
    // Hallo: healthy
    wordProgress.push({
      userId: uid, wordId: 'w-easy-001', timesSeen: 4, lastSeenAt: seen, recentAccuracy: 1, consecutiveWrong: 0,
      history: hist(4, () => ({ mode: 'EN_TO_DE_TYPE', correct: true, almost: false })),
    });
  }
  return { manifest, exercises, words, attempts, wordProgress };
}

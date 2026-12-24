// Wortweg content validator.
// Usage: cd content && npm install && npm run validate
// Checks every rule in docs/specs/05-content-spec.md that can be checked mechanically.
// Exit code 1 on any error. Warnings are printed but do not fail the run.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SEED = path.join(ROOT, 'seed');
const SCHEMAS = path.join(ROOT, 'schemas');

const LEVELS = ['easy', 'medium', 'hard'];
const LEVEL_ENUM = { easy: 'EASY', medium: 'MEDIUM', hard: 'HARD' };
const TYPES = { reading: { prefix: 'rd', enum: 'READING' }, writing: { prefix: 'wr', enum: 'WRITING' }, listening: { prefix: 'ls', enum: 'LISTENING' } };
const WORD_COUNTS = { easy: 100, medium: 150, hard: 200 };
const LESSON_FILES = [
  { file: 'lessons/lessons-001-030.json', from: 1, to: 30 },
  { file: 'lessons/lessons-031-060.json', from: 31, to: 60 },
  { file: 'lessons/lessons-061-090.json', from: 61, to: 90 },
  { file: 'lessons/lessons-091-100.json', from: 91, to: 100 },
];
const WORD_FILES = LEVELS.map((l) => `words/${l}.json`);
const EXERCISE_FILES = [];
for (const t of Object.keys(TYPES)) for (const l of LEVELS) EXERCISE_FILES.push({ file: `exercises/${t}-${l}.json`, type: t, level: l });
const ALL_FILES = [...WORD_FILES, ...EXERCISE_FILES.map((e) => e.file), ...LESSON_FILES.map((l) => l.file)];
const FINAL_EXERCISES = ['rd-hard-19', 'rd-hard-20', 'wr-hard-19', 'wr-hard-20', 'ls-hard-19', 'ls-hard-20'];

// Level rules from the spec
const RULES = {
  easy:   { readWords: [60, 110],  readQ: 5, audioWords: [30, 60],   items: 4, rate: 0.85, wMin: 25, wMax: 60,  wSent: 3, req: [2, 3], exampleMax: 12 },
  medium: { readWords: [110, 180], readQ: 6, audioWords: [60, 100],  items: 5, rate: 0.95, wMin: 50, wMax: 100, wSent: 5, req: [3, 4], exampleMax: 15 },
  hard:   { readWords: [180, 280], readQ: 8, audioWords: [100, 150], items: 6, rate: 1.0,  wMin: 90, wMax: 160, wSent: 7, req: [4, 5], exampleMax: 20 },
};

// ---------- reporting ----------
const report = new Map(); // file -> {items, errors[], warnings[]}
const rep = (file) => {
  if (!report.has(file)) report.set(file, { items: 0, errors: [], warnings: [] });
  return report.get(file);
};
const err = (file, msg) => rep(file).errors.push(msg);
const warn = (file, msg) => rep(file).warnings.push(msg);

// ---------- text helpers ----------
export const wordCount = (s) => s.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
export const sentenceCount = (s) => s.split(/[.!?]+/).filter((p) => /\p{L}/u.test(p)).length;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const containsForm = (text, form) =>
  new RegExp(`(^|[^\\p{L}])${esc(form)}(?=$|[^\\p{L}])`, 'iu').test(text);

function newWordsForDay(day) {
  if (day <= 10) return 4;
  if (day <= 30) return 3;
  if (day <= 60) return 5;
  if (day <= 80) return 7;
  if (day <= 90) return 6;
  return 0;
}
function levelForDay(day) {
  if (day <= 30) return 'easy';
  if (day <= 60) return 'medium';
  return 'hard';
}
// Rotation: k mod 3 == 1 -> READING+LISTENING, == 2 -> WRITING+READING, == 0 -> LISTENING+WRITING
export function expectedExercises(day) {
  if (day > 90) return null;
  const level = levelForDay(day);
  const kTarget = day - 30 * LEVELS.indexOf(level);
  const n = { rd: 0, ls: 0, wr: 0 };
  let result = [];
  for (let k = 1; k <= kTarget; k++) {
    const pair = k % 3 === 1 ? ['rd', 'ls'] : k % 3 === 2 ? ['wr', 'rd'] : ['ls', 'wr'];
    result = pair.map((p) => `${p}-${level}-${String(++n[p]).padStart(2, '0')}`);
  }
  return result;
}

// ---------- load ----------
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const schemas = {};
for (const name of ['word', 'exercise', 'lesson', 'manifest']) {
  const p = path.join(SCHEMAS, `${name}.schema.json`);
  schemas[name] = ajv.compile(JSON.parse(fs.readFileSync(p, 'utf8')));
}

function load(file, schemaName) {
  const p = path.join(SEED, file);
  rep(file);
  if (!fs.existsSync(p)) { err(file, 'file is missing'); return null; }
  let data;
  try {
    const raw = fs.readFileSync(p, 'utf8');
    if (raw.charCodeAt(0) === 0xfeff) err(file, 'file starts with a BOM');
    data = JSON.parse(raw);
  } catch (e) { err(file, `does not parse: ${e.message}`); return null; }
  const validate = schemas[schemaName];
  if (!validate(data)) {
    for (const e of validate.errors.slice(0, 30)) err(file, `schema: ${e.instancePath || '/'} ${e.message}${e.params ? ' ' + JSON.stringify(e.params) : ''}`);
    if (validate.errors.length > 30) err(file, `schema: ... and ${validate.errors.length - 30} more`);
  }
  if (Array.isArray(data)) rep(file).items = data.length;
  return data;
}

// ---------- words ----------
const words = new Map(); // id -> word
const wordFileOf = new Map();
const lemmaSeen = new Map();
for (const level of LEVELS) {
  const file = `words/${level}.json`;
  const data = load(file, 'word');
  if (!Array.isArray(data)) continue;
  if (data.length !== WORD_COUNTS[level]) err(file, `expected ${WORD_COUNTS[level]} words, found ${data.length}`);
  const expectedIds = new Set(Array.from({ length: WORD_COUNTS[level] }, (_, i) => `w-${level}-${String(i + 1).padStart(3, '0')}`));
  for (const w of data) {
    if (!w || typeof w !== 'object') continue;
    if (words.has(w.id)) err(file, `duplicate id ${w.id}`);
    if (!expectedIds.has(w.id)) err(file, `id ${w.id} does not match w-${level}-001..${WORD_COUNTS[level]}`);
    expectedIds.delete(w.id);
    words.set(w.id, w);
    wordFileOf.set(w.id, file);
    if (w.level !== LEVEL_ENUM[level]) err(file, `${w.id}: level ${w.level} but file is ${level}`);
    const key = `${String(w.lemma).toLowerCase()}|${w.article ?? ''}`;
    if (lemmaSeen.has(key)) err(file, `${w.id}: duplicate lemma "${w.article ? w.article + ' ' : ''}${w.lemma}" (also ${lemmaSeen.get(key)})`);
    else lemmaSeen.set(key, w.id);
    if (w.partOfSpeech === 'NOUN') {
      if (!/^\p{Lu}/u.test(w.lemma)) err(file, `${w.id}: noun lemma "${w.lemma}" must be capitalised`);
      if (w.plural !== '—' && !/^die \p{Lu}/u.test(w.plural)) err(file, `${w.id}: plural "${w.plural}" must be "die ..." or "—"`);
    }
    // syllable nuclei = vowels not marked non-syllabic (U+032F); polysyllables need a stress mark
    const nuclei = typeof w.ipa === 'string' ? (w.ipa.match(/[aeiouyɛɪɔʊøœæɐəʏ](?!̯)/g) ?? []).length : 0;
    if (nuclei > 1 && !w.ipa.includes('ˈ')) err(file, `${w.id}: IPA ${w.ipa} has no stress mark`);
    if (typeof w.exampleDe === 'string' && wordCount(w.exampleDe) > RULES[level].exampleMax)
      warn(file, `${w.id}: exampleDe has ${wordCount(w.exampleDe)} words (> ${RULES[level].exampleMax})`);
    if (/[\/]/.test(w.pronunciationHint ?? '') && /[ʃʒçɛɪʊŋː]/.test(w.pronunciationHint)) err(file, `${w.id}: pronunciationHint must not use IPA`);
  }
  if (expectedIds.size) err(file, `missing ids: ${[...expectedIds].slice(0, 10).join(', ')}${expectedIds.size > 10 ? ' ...' : ''}`);
}

// ---------- lessons ----------
const lessonsByDay = new Map();
for (const lf of LESSON_FILES) {
  const data = load(lf.file, 'lesson');
  if (!Array.isArray(data)) continue;
  const n = lf.to - lf.from + 1;
  if (data.length !== n) err(lf.file, `expected ${n} lessons, found ${data.length}`);
  for (const l of data) {
    if (!l || typeof l !== 'object') continue;
    if (l.day < lf.from || l.day > lf.to) err(lf.file, `${l.id}: day ${l.day} outside ${lf.from}..${lf.to}`);
    if (l.id !== `day-${String(l.day).padStart(3, '0')}`) err(lf.file, `${l.id}: id does not match day ${l.day}`);
    if (lessonsByDay.has(l.day)) err(lf.file, `duplicate day ${l.day}`);
    lessonsByDay.set(l.day, { ...l, _file: lf.file });
  }
}
for (let d = 1; d <= 100; d++) if (!lessonsByDay.has(d) && rep(LESSON_FILES.find((f) => d >= f.from && d <= f.to).file).items) err(LESSON_FILES.find((f) => d >= f.from && d <= f.to).file, `day ${d} is missing`);

// ---------- exercises ----------
const exercises = new Map();
for (const ef of EXERCISE_FILES) {
  const data = load(ef.file, 'exercise');
  if (!Array.isArray(data)) continue;
  const { prefix } = TYPES[ef.type];
  const expectedIds = new Set(Array.from({ length: 20 }, (_, i) => `${prefix}-${ef.level}-${String(i + 1).padStart(2, '0')}`));
  for (const x of data) {
    if (!x || typeof x !== 'object') continue;
    if (exercises.has(x.id)) err(ef.file, `duplicate id ${x.id}`);
    if (!expectedIds.has(x.id)) err(ef.file, `id ${x.id} does not match ${prefix}-${ef.level}-01..20`);
    expectedIds.delete(x.id);
    if (x.type !== TYPES[ef.type].enum) err(ef.file, `${x.id}: type ${x.type} does not match file`);
    if (x.level !== LEVEL_ENUM[ef.level]) err(ef.file, `${x.id}: level ${x.level} does not match file`);
    exercises.set(x.id, { ...x, _file: ef.file, _level: ef.level });
  }
  if (expectedIds.size) err(ef.file, `missing ids: ${[...expectedIds].join(', ')}`);
}

// ---------- lesson track rules ----------
const exerciseDay = new Map();
const wordLessonDays = new Map();
for (const [day, l] of [...lessonsByDay.entries()].sort((a, b) => a[0] - b[0])) {
  const f = l._file;
  const lvl = levelForDay(day);
  if (l.level !== LEVEL_ENUM[lvl]) err(f, `${l.id}: level ${l.level}, expected ${LEVEL_ENUM[lvl]}`);
  for (const wid of l.newWordIds ?? []) {
    if (!words.has(wid)) { err(f, `${l.id}: newWordIds references unknown ${wid}`); continue; }
    if (!wordLessonDays.has(wid)) wordLessonDays.set(wid, []);
    wordLessonDays.get(wid).push(day);
    if (words.get(wid).level !== LEVEL_ENUM[lvl]) err(f, `${l.id}: new word ${wid} is not ${LEVEL_ENUM[lvl]}`);
  }
  for (const xid of l.exerciseIds ?? []) if (!exercises.has(xid)) err(f, `${l.id}: exerciseIds references unknown ${xid}`);
  if (day <= 90) {
    if (l.kind !== 'LEARN') err(f, `${l.id}: kind must be LEARN`);
    if (l.review !== null) err(f, `${l.id}: review must be null`);
    if ((l.newWordIds ?? []).length !== newWordsForDay(day)) err(f, `${l.id}: ${l.newWordIds?.length} new words, expected ${newWordsForDay(day)}`);
    const exp = expectedExercises(day);
    if (JSON.stringify(l.exerciseIds) !== JSON.stringify(exp)) err(f, `${l.id}: exerciseIds ${JSON.stringify(l.exerciseIds)}, expected ${JSON.stringify(exp)}`);
    for (const xid of l.exerciseIds ?? []) {
      if (exerciseDay.has(xid)) err(f, `${l.id}: exercise ${xid} already used on day ${exerciseDay.get(xid)}`);
      else exerciseDay.set(xid, day);
    }
    if (!l.grammarNote) err(f, `${l.id}: LEARN lesson needs a grammarNote`);
    else {
      const wc = wordCount(l.grammarNote.bodyMarkdown);
      if (wc < 80 || wc > 200) err(f, `${l.id}: grammar note has ${wc} words (80..200)`);
    }
    if (!l.culturalTip) err(f, `${l.id}: LEARN lesson needs a culturalTip`);
  } else if (day <= 99) {
    if (l.kind !== 'REVIEW') err(f, `${l.id}: kind must be REVIEW`);
    if (!l.review || l.review.weakWords !== 25 || l.review.retakeLowestExercises !== 2) err(f, `${l.id}: review must be {weakWords:25, retakeLowestExercises:2}`);
    if ((l.newWordIds ?? []).length || (l.exerciseIds ?? []).length) err(f, `${l.id}: REVIEW lessons have empty newWordIds/exerciseIds`);
  } else {
    if (l.kind !== 'FINAL') err(f, `${l.id}: kind must be FINAL`);
    if (l.review !== null) err(f, `${l.id}: review must be null`);
    if ((l.newWordIds ?? []).length) err(f, `${l.id}: FINAL has no new words`);
    if (JSON.stringify(l.exerciseIds) !== JSON.stringify(FINAL_EXERCISES)) err(f, `${l.id}: exerciseIds must be ${JSON.stringify(FINAL_EXERCISES)}`);
  }
}
if (lessonsByDay.size === 100) {
  for (const xid of exercises.keys()) if (!exerciseDay.has(xid)) err(exercises.get(xid)._file, `${xid} is not used on any day 1..90`);
}
if (lessonsByDay.size) {
  for (const [wid, w] of words) {
    const f = wordFileOf.get(wid);
    const days = wordLessonDays.get(wid) ?? [];
    if (days.length !== 1) { err(f, `${wid} appears in ${days.length} lessons' newWordIds (expected exactly 1)`); continue; }
    if (w.introducedOnDay !== days[0]) err(f, `${wid}: introducedOnDay ${w.introducedOnDay} but lesson day ${days[0]}`);
  }
}

// ---------- exercise content rules ----------
const idxStats = new Map(); // file -> {mcq:[0,0,0,0], tf:[0,0]}
const stats = (f) => { if (!idxStats.has(f)) idxStats.set(f, { mcq: [0, 0, 0, 0], tf: [0, 0] }); return idxStats.get(f); };
for (const [xid, x] of exercises) {
  const f = x._file; const R = RULES[x._level];
  const day = exerciseDay.get(xid);
  for (const wid of x.wordIds ?? []) if (!words.has(wid)) err(f, `${xid}: wordIds references unknown ${wid}`);
  if (new Set(x.wordIds).size !== (x.wordIds ?? []).length) err(f, `${xid}: duplicate wordIds`);
  if (day && (x.wordIds ?? []).length) {
    const known = x.wordIds.filter((w) => words.has(w) && words.get(w).introducedOnDay <= day).length;
    if (known / x.wordIds.length < 0.7) warn(f, `${xid} (day ${day}): only ${known}/${x.wordIds.length} wordIds introduced by that day`);
  }
  if (x.reading) {
    const r = x.reading;
    const wc = wordCount(r.passageDe);
    if (wc < R.readWords[0] || wc > R.readWords[1]) err(f, `${xid}: passage has ${wc} words (${R.readWords.join('..')})`);
    if (r.questions.length !== R.readQ) err(f, `${xid}: ${r.questions.length} questions, expected ${R.readQ}`);
    const qids = new Set();
    let tf = 0, mcq = 0;
    for (const q of r.questions) {
      if (qids.has(q.id)) err(f, `${xid}: duplicate question id ${q.id}`);
      qids.add(q.id);
      if (q.answerIndex >= q.options.length) err(f, `${xid}/${q.id}: answerIndex ${q.answerIndex} >= ${q.options.length} options`);
      if (q.kind === 'TRUE_FALSE') {
        tf++;
        if (JSON.stringify(q.options) !== '["Richtig","Falsch"]') err(f, `${xid}/${q.id}: TRUE_FALSE options must be ["Richtig","Falsch"]`);
        stats(f).tf[q.answerIndex] = (stats(f).tf[q.answerIndex] ?? 0) + 1;
      } else {
        mcq++;
        if (q.options.length !== 4) err(f, `${xid}/${q.id}: MCQ needs 4 options`);
        if (new Set(q.options).size !== q.options.length) err(f, `${xid}/${q.id}: duplicate options`);
        stats(f).mcq[q.answerIndex]++;
      }
      if (!q.explanation || q.explanation.length < 10) err(f, `${xid}/${q.id}: explanation too short`);
    }
    if (!tf || !mcq) warn(f, `${xid}: questions should mix MCQ and TRUE_FALSE`);
  }
  if (x.listening) {
    const L = x.listening;
    const wc = wordCount(L.audioText);
    if (wc < R.audioWords[0] || wc > R.audioWords[1]) err(f, `${xid}: audioText has ${wc} words (${R.audioWords.join('..')})`);
    if (L.speechRate !== R.rate) err(f, `${xid}: speechRate ${L.speechRate}, expected ${R.rate}`);
    if (L.items.length !== R.items) err(f, `${xid}: ${L.items.length} items, expected ${R.items}`);
    if (/(^|\n|\.\s)\s*\p{Lu}\p{Ll}+:\s/u.test(L.audioText)) err(f, `${xid}: audioText seems to contain a speaker label`);
    let dict = 0;
    const ids = new Set();
    for (const it of L.items) {
      if (ids.has(it.id)) err(f, `${xid}: duplicate item id ${it.id}`);
      ids.add(it.id);
      if (it.kind === 'DICTATION') {
        dict++;
        if (!L.audioText.includes(it.segmentText)) err(f, `${xid}/${it.id}: segmentText not found verbatim in audioText`);
        if (!it.acceptedAnswers || it.acceptedAnswers[0] !== it.segmentText) err(f, `${xid}/${it.id}: acceptedAnswers[0] must equal segmentText`);
        // Prompt/segment consistency (review round 1, M1): if the prompt points at "sentence N",
        // sentence N of audioText (split after . ! ?) must equal segmentText or end with it.
        // If it is only a tail (e.g. quoted speech after "X sagt:"), the prompt must say "only".
        const ref = /\bsentence\s+(\d+)\b/i.exec(it.prompt || '');
        if (ref) {
          const sentences = (L.audioText.match(/[^.!?]+[.!?]+/g) || []).map((s) => s.trim());
          const n = Number(ref[1]);
          const sn = sentences[n - 1];
          if (sn === undefined) err(f, `${xid}/${it.id}: prompt refers to sentence ${n}, but audioText has only ${sentences.length} sentences`);
          else if (sn !== it.segmentText) {
            if (!sn.endsWith(it.segmentText)) err(f, `${xid}/${it.id}: sentence ${n} of audioText ("${sn}") does not equal or end with segmentText ("${it.segmentText}")`);
            else if (!/\bonly\b/i.test(it.prompt)) err(f, `${xid}/${it.id}: segmentText is only part of sentence ${n} ("${sn}"); the prompt must ask for only that part`);
          }
        }
      } else {
        if (it.answerIndex >= it.options.length) err(f, `${xid}/${it.id}: answerIndex out of range`);
        if (new Set(it.options).size !== it.options.length) err(f, `${xid}/${it.id}: duplicate options`);
        if (it.options.length === 4) stats(f).mcq[it.answerIndex]++;
      }
    }
    if (dict < 2) err(f, `${xid}: needs at least 2 DICTATION items, has ${dict}`);
  }
  if (x.writing) {
    const W = x.writing;
    if (W.minWords !== R.wMin || W.maxWords !== R.wMax) err(f, `${xid}: minWords/maxWords must be ${R.wMin}/${R.wMax}`);
    if (W.minSentences !== R.wSent) err(f, `${xid}: minSentences must be ${R.wSent}`);
    const n = W.requiredWordIds.length;
    if (n < R.req[0] || n > R.req[1]) err(f, `${xid}: ${n} requiredWordIds (${R.req.join('..')})`);
    const wc = wordCount(W.modelAnswerDe);
    if (wc < W.minWords || wc > W.maxWords) err(f, `${xid}: modelAnswerDe has ${wc} words (${W.minWords}..${W.maxWords})`);
    const sc = sentenceCount(W.modelAnswerDe);
    if (sc < W.minSentences) err(f, `${xid}: modelAnswerDe has ${sc} sentences (< ${W.minSentences})`);
    for (const wid of W.requiredWordIds) {
      const w = words.get(wid);
      if (!w) { err(f, `${xid}: requiredWordIds references unknown ${wid}`); continue; }
      if (day && w.introducedOnDay > day) err(f, `${xid}: required word ${wid} (${w.lemma}) introduced on day ${w.introducedOnDay}, after day ${day}`);
      const cands = [w.lemma, ...(w.forms ?? [])];
      if (!cands.some((c) => containsForm(W.modelAnswerDe, c))) err(f, `${xid}: model answer does not contain required word ${wid} (${w.lemma})`);
      if (!(x.wordIds ?? []).includes(wid)) warn(f, `${xid}: required word ${wid} not listed in wordIds`);
    }
  }
}
for (const [f, s] of idxStats) {
  const total = s.mcq.reduce((a, b) => a + b, 0);
  if (total >= 8) {
    const max = Math.max(...s.mcq);
    if (max / total > 0.45) warn(f, `answerIndex skew: ${JSON.stringify(s.mcq)} (MCQ)`);
  }
  const tft = s.tf[0] + s.tf[1];
  if (tft >= 8 && Math.max(...s.tf) / tft > 0.65) warn(f, `Richtig/Falsch skew: ${JSON.stringify(s.tf)}`);
}

// ---------- manifest ----------
{
  const file = 'manifest.json';
  const m = load(file, 'manifest');
  if (m) {
    rep(file).items = 1;
    const listed = new Set(m.files ?? []);
    for (const f of ALL_FILES) if (!listed.has(f)) err(file, `files is missing ${f}`);
    for (const f of listed) if (!ALL_FILES.includes(f)) err(file, `files lists unknown ${f}`);
    const c = m.counts ?? {};
    if (c.words !== words.size) err(file, `counts.words ${c.words} but found ${words.size}`);
    if (c.exercises !== exercises.size) err(file, `counts.exercises ${c.exercises} but found ${exercises.size}`);
    if (c.lessons !== lessonsByDay.size) err(file, `counts.lessons ${c.lessons} but found ${lessonsByDay.size}`);
  }
}

// ---------- summary ----------
const pos = {};
for (const w of words.values()) pos[w.partOfSpeech] = (pos[w.partOfSpeech] ?? 0) + 1;
let errors = 0, warnings = 0;
const rows = [];
for (const [file, r] of report) {
  errors += r.errors.length; warnings += r.warnings.length;
  rows.push({ file, items: r.items, errors: r.errors.length, warnings: r.warnings.length });
}
for (const [file, r] of report) {
  for (const e of r.errors) console.log(`ERROR   ${file}: ${e}`);
}
for (const [file, r] of report) {
  for (const w of r.warnings) console.log(`WARN    ${file}: ${w}`);
}
console.log('');
console.table(rows);
console.log(`Words: ${words.size}  Exercises: ${exercises.size}  Lessons: ${lessonsByDay.size}`);
console.log(`Parts of speech: ${JSON.stringify(pos)}`);
console.log(`${errors} error(s), ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);

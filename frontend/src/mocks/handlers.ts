import { delay, http, HttpResponse, type JsonBodyType } from 'msw';
import { API_BASE_URL } from '@/api/client';
import type {
  Answers,
  AttemptResult,
  ExercisePublic,
  ExerciseSummary,
  LessonDetail,
  LessonRun,
  LessonSummary,
  StationStatus,
  TrackStation,
  User,
  VocabAnswer,
  VocabItem,
  VocabMode,
  Word,
  WordProgressView,
  Settings,
  ItemResult,
  ExerciseType,
  Level,
} from '@/types/api';
import {
  CONTENT_VERSION,
  EXERCISES,
  TRACK_META,
  WORDS,
  dataFor,
  db,
  lessonFor,
  localDateIn,
  newId,
  save,
  shiftDate,
  type LP,
  type MockUser,
  type SeedExercise,
} from './db';
import {
  applyAnswer,
  checkVocab,
  dictationScore,
  fakeAi,
  isWeak,
  recentAccuracy,
  statusOf,
  weakness,
  writingRubric,
  type SeedWord,
  type WP,
} from './engine';

const B = API_BASE_URL;
save();

// ---------- helpers ----------
function err(status: number, error: string, message: string, path: string, fieldErrors?: Record<string, string>) {
  return HttpResponse.json(
    { status, error, message, path, timestamp: new Date().toISOString(), ...(fieldErrors ? { fieldErrors } : {}) },
    { status },
  );
}
const ok = (body: JsonBodyType, status = 200) => HttpResponse.json(body, { status });
const pathOf = (req: Request) => new URL(req.url).pathname;

function authUser(req: Request): MockUser | null {
  const h = req.headers.get('Authorization') ?? '';
  const m = /^Bearer mock\.(.+)$/.exec(h);
  if (!m) return null;
  return db.users.find((u) => u.id === m[1]) ?? null;
}

function publicUser(u: MockUser): User {
  return { id: u.id, email: u.email, displayName: u.displayName, createdAt: u.createdAt, settings: u.settings };
}

function publicWord(w: SeedWord): Word {
  // Contract `Word` has no `forms`; strip it so the mock matches 04-api-contract.md exactly.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { forms, ...rest } = w;
  return rest;
}

const exSummary = (e: SeedExercise): ExerciseSummary => ({
  id: e.id,
  type: e.type,
  level: e.level,
  title: e.title,
  topic: e.topic,
  estimatedMinutes: e.estimatedMinutes,
});

function exPublic(e: SeedExercise): ExercisePublic {
  const base: ExercisePublic = { ...exSummary(e), instructions: e.instructions, wordIds: e.wordIds };
  if (e.reading)
    base.reading = {
      passageDe: e.reading.passageDe,
      questions: e.reading.questions.map(({ id, kind, prompt, options }) => ({ id, kind, prompt, options })),
    };
  if (e.listening)
    base.listening = {
      audioText: e.listening.audioText,
      speechRate: e.listening.speechRate,
      items: e.listening.items.map(({ id, kind, prompt, segmentText, options }) => ({ id, kind, prompt, segmentText, options })),
    };
  if (e.writing)
    base.writing = {
      promptEn: e.writing.promptEn,
      requiredWords: e.writing.requiredWordIds.map((id) => {
        const w = WORDS.find((x) => x.id === id)!;
        return { id, lemma: w.lemma, translation: w.translation };
      }),
      minWords: e.writing.minWords,
      maxWords: e.writing.maxWords,
      minSentences: e.writing.minSentences,
      rubricFocus: e.writing.rubricFocus,
    };
  return base;
}

function lessonDetail(day: number): LessonDetail | null {
  const l = lessonFor(day);
  if (!l) return null;
  return {
    day: l.day,
    level: l.level,
    kind: l.kind,
    title: l.title,
    theme: l.theme,
    objectives: l.objectives,
    newWords: l.newWordIds.map((id) => publicWord(WORDS.find((w) => w.id === id)!)),
    exercises: l.exerciseIds.map((id) => exSummary(EXERCISES.find((e) => e.id === id)!)),
    grammarNote: l.grammarNote,
    culturalTip: l.culturalTip,
    review: l.review,
  };
}

function progressView(wordId: string, p: WP | undefined): WordProgressView {
  return {
    wordId,
    status: statusOf(p),
    box: p?.box ?? 0,
    dueAt: p?.dueAt ?? null,
    recentAccuracy: p ? recentAccuracy(p.history) : null,
    last5: p ? p.history.slice(0, 5).map((h) => h.correct) : [],
    timesSeen: p?.timesSeen ?? 0,
    timesCorrect: p?.timesCorrect ?? 0,
  };
}

function today(u: MockUser) {
  return localDateIn(u.settings.timezone);
}

function addXp(u: MockUser, xp: number, answers = 0, minutes = 0) {
  const d = dataFor(u.id);
  const t = today(u);
  const a = (d.activity[t] ??= { xp: 0, answers: 0, minutes: 0 });
  a.xp += xp;
  a.answers += answers;
  a.minutes += minutes;
  u.xp += xp;
  if (xp > 0 || answers > 0) {
    if (u.lastActive !== t) {
      u.currentStreak = u.lastActive === shiftDate(t, -1) ? u.currentStreak + 1 : 1;
      u.longestStreak = Math.max(u.longestStreak, u.currentStreak);
      u.lastActive = t;
    }
  }
}

function introduce(u: MockUser, ids: string[]) {
  const d = dataFor(u.id);
  const now = new Date().toISOString();
  for (const id of ids) {
    if (d.progress[id] || !WORDS.some((w) => w.id === id)) continue;
    d.progress[id] = { wordId: id, box: 0, dueAt: now, history: [], consecutiveWrong: 0, introducedAt: now, timesSeen: 0, timesCorrect: 0, mastered: false };
  }
}

// ---------- track / unlock policy (06 §7) ----------
function track(u: MockUser): TrackStation[] {
  const d = dataFor(u.id);
  const t = today(u);
  const out: TrackStation[] = [];
  for (const meta of TRACK_META) {
    const lp = d.lessons[meta.day];
    const prev = d.lessons[meta.day - 1];
    let status: StationStatus;
    let unlocksOn: string | null = null;
    if (lp) status = lp.status === 'COMPLETED' || lp.completedAt ? 'COMPLETED' : 'IN_PROGRESS';
    else if (meta.day === 1) status = 'AVAILABLE';
    else if (prev?.completedLocalDate) {
      if (t > prev.completedLocalDate) status = 'AVAILABLE';
      else {
        status = 'UNLOCKS_TOMORROW';
        unlocksOn = shiftDate(prev.completedLocalDate, 1);
      }
    } else status = 'LOCKED';
    if (lp && lp.status === 'IN_PROGRESS' && lp.completedAt) status = 'COMPLETED';
    out.push({
      day: meta.day,
      level: meta.level,
      kind: meta.kind,
      title: meta.title,
      status,
      score: lp?.score ?? null,
      completedAt: lp?.completedAt ?? null,
      unlocksOn,
    });
  }
  return out;
}

function runView(lp: LP, status: StationStatus): LessonRun {
  return {
    day: lp.day,
    status,
    steps: { ...lp.steps },
    warmupWordIds: lp.warmupWordIds,
    exerciseIds: lp.exerciseIds,
    reviewWordIds: lp.reviewWordIds,
    exerciseScores: { ...lp.exerciseScores },
  };
}

function weakSorted(u: MockUser) {
  const d = dataFor(u.id);
  return Object.values(d.progress)
    .filter(isWeak)
    .sort((a, b) => weakness(b) - weakness(a));
}

// ---------- vocab session (06 §3) ----------
function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function modeFor(w: SeedWord, p: WP, weak: boolean): VocabMode {
  const noun = !!w.article;
  if (weak) return Math.random() < 0.5 ? 'EN_TO_DE_TYPE' : 'LISTEN_TYPE';
  if (p.box <= 1) return noun && Math.random() < 0.3 ? 'ARTICLE' : 'DE_TO_EN_CHOICE';
  if (p.box <= 3) {
    const opts: VocabMode[] = noun ? ['EN_TO_DE_TYPE', 'LISTEN_TYPE', 'ARTICLE'] : ['EN_TO_DE_TYPE', 'LISTEN_TYPE'];
    return opts[Math.floor(Math.random() * opts.length)];
  }
  return Math.random() < 0.5 ? 'EN_TO_DE_TYPE' : 'LISTEN_TYPE';
}

function itemFor(w: SeedWord, mode: VocabMode): VocabItem {
  const itemId = newId('it');
  switch (mode) {
    case 'DE_TO_EN_CHOICE': {
      const distractors = shuffle(WORDS.filter((x) => x.id !== w.id && x.translation !== w.translation).map((x) => x.translation)).slice(0, 3);
      return { itemId, wordId: w.id, mode, prompt: w.article ? `${w.article} ${w.lemma}` : w.lemma, options: shuffle([w.translation, ...distractors]) };
    }
    case 'ARTICLE':
      return { itemId, wordId: w.id, mode, prompt: w.lemma, options: ['der', 'die', 'das'] };
    case 'EN_TO_DE_TYPE':
      return { itemId, wordId: w.id, mode, prompt: w.translation };
    case 'LISTEN_TYPE':
      return { itemId, wordId: w.id, mode, prompt: '', ttsText: w.article ? `${w.article} ${w.lemma}` : w.lemma };
  }
}

// ---------- graders ----------
function grade(u: MockUser, e: SeedExercise, answers: Answers): Pick<AttemptResult, 'score' | 'itemResults' | 'reveal' | 'writingFeedback' | 'graderType'> {
  if (e.reading && answers.kind === 'READING') {
    const items: ItemResult[] = e.reading.questions.map((q) => {
      const given = answers.choices[q.id];
      return {
        id: q.id,
        correct: given === q.answerIndex,
        score: given === q.answerIndex ? 1 : 0,
        given: given === undefined ? '' : q.options[given] ?? '',
        expected: q.options[q.answerIndex],
        explanation: q.explanation,
      };
    });
    const score = Math.round((100 * items.filter((i) => i.correct).length) / items.length);
    return { score, itemResults: items, reveal: { passageEn: e.reading.passageEn }, graderType: 'AUTO' };
  }
  if (e.listening && answers.kind === 'LISTENING') {
    const items: ItemResult[] = e.listening.items.map((it) => {
      const given = answers.responses[it.id];
      if (it.kind === 'MCQ') {
        const ok = given === it.answerIndex;
        return { id: it.id, correct: ok, score: ok ? 1 : 0, given: typeof given === 'number' ? it.options?.[given] ?? '' : '', expected: it.options?.[it.answerIndex ?? 0] ?? '' };
      }
      const s = dictationScore(String(given ?? ''), it.acceptedAnswers ?? [it.segmentText ?? '']);
      return { id: it.id, correct: s >= 0.85, score: Math.round(s * 100) / 100, given: String(given ?? ''), expected: it.acceptedAnswers?.[0] ?? it.segmentText ?? '' };
    });
    const score = Math.round((100 * items.reduce((s, i) => s + i.score, 0)) / items.length);
    return { score, itemResults: items, reveal: { audioText: e.listening.audioText }, graderType: 'AUTO' };
  }
  if (e.writing && answers.kind === 'WRITING') {
    const required = e.writing.requiredWordIds.map((id) => WORDS.find((w) => w.id === id)!);
    const rubric = writingRubric(answers.text, { ...e.writing, required });
    const ai = fakeAi(answers.text, required);
    const adj = ai.issues.length ? -Math.min(10, ai.issues.length * 3) : 5;
    void u;
    return {
      score: Math.max(0, Math.min(100, rubric.score + adj)),
      itemResults: [],
      reveal: { modelAnswerDe: e.writing.modelAnswerDe },
      writingFeedback: { rubric: { criteria: rubric.criteria }, ai },
      graderType: 'RUBRIC+AI',
    };
  }
  return { score: 0, itemResults: [], reveal: {}, graderType: 'AUTO' };
}

// ---------- handlers ----------
const LAT = () => delay(import.meta.env.MODE === 'test' ? 0 : 180);

export const handlers = [
  // ----- Auth -----
  http.post(`${B}/auth/register`, async ({ request }) => {
    await LAT();
    const body = (await request.json()) as { email?: string; password?: string; displayName?: string; timezone?: string };
    const fe: Record<string, string> = {};
    if (!body.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) fe.email = 'must be a valid email';
    if (!body.password || body.password.length < 8) fe.password = 'must be at least 8 characters';
    if (!body.displayName?.trim()) fe.displayName = 'must not be blank';
    if (Object.keys(fe).length) return err(400, 'VALIDATION_FAILED', 'Please check the highlighted fields.', pathOf(request), fe);
    if (db.users.some((u) => u.email.toLowerCase() === body.email!.toLowerCase()))
      return err(409, 'EMAIL_TAKEN', 'An account with this email already exists.', pathOf(request), { email: 'is already registered' });
    const u: MockUser = {
      id: newId('u'),
      email: body.email!,
      password: body.password!,
      displayName: body.displayName!.trim(),
      createdAt: new Date().toISOString(),
      settings: { timezone: body.timezone || 'Asia/Kolkata', speechRate: 0.9, voiceName: null, theme: 'system', reminderTime: null },
      xp: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastActive: null,
    };
    db.users.push(u);
    dataFor(u.id);
    save();
    return ok({ token: `mock.${u.id}`, user: publicUser(u) }, 201);
  }),

  http.post(`${B}/auth/login`, async ({ request }) => {
    await LAT();
    const body = (await request.json()) as { email?: string; password?: string };
    const u = db.users.find((x) => x.email.toLowerCase() === (body.email ?? '').toLowerCase());
    if (!u || u.password !== body.password) return err(401, 'UNAUTHORIZED', 'Email or password is incorrect.', pathOf(request));
    return ok({ token: `mock.${u.id}`, user: publicUser(u) });
  }),

  http.get(`${B}/me`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    return ok(publicUser(u));
  }),

  http.patch(`${B}/me/settings`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const patch = (await request.json()) as Partial<Settings>;
    if (patch.speechRate !== undefined && (patch.speechRate < 0.6 || patch.speechRate > 1.2))
      return err(400, 'VALIDATION_FAILED', 'Speech rate must be between 0.6 and 1.2.', pathOf(request), { speechRate: 'must be between 0.6 and 1.2' });
    u.settings = { ...u.settings, ...patch };
    save();
    return ok(publicUser(u));
  }),

  // ----- Content -----
  http.get(`${B}/content/version`, async () => {
    await delay(60);
    return ok({ version: CONTENT_VERSION, counts: { words: WORDS.length, exercises: EXERCISES.length, lessons: TRACK_META.length } });
  }),
  http.get(`${B}/content/words`, async ({ request }) => {
    await delay(80);
    const level = new URL(request.url).searchParams.get('level');
    return ok(WORDS.filter((w) => !level || w.level === level).map(publicWord));
  }),
  http.get(`${B}/content/words/:id`, async ({ request, params }) => {
    const w = WORDS.find((x) => x.id === params.id);
    return w ? ok(publicWord(w)) : err(404, 'NOT_FOUND', 'Word not found.', pathOf(request));
  }),
  http.get(`${B}/content/lessons`, async () => {
    await delay(80);
    const out: LessonSummary[] = TRACK_META.map((m) => {
      const l = lessonFor(m.day)!;
      return {
        day: m.day,
        level: m.level,
        kind: m.kind,
        title: m.title,
        theme: m.theme,
        newWordCount: l.newWordIds.length,
        exerciseTypes: l.exerciseIds.map((id) => EXERCISES.find((e) => e.id === id)!.type),
      };
    });
    return ok(out);
  }),
  http.get(`${B}/content/lessons/:day`, async ({ request, params }) => {
    await delay(80);
    const d = lessonDetail(Number(params.day));
    return d ? ok(d) : err(404, 'NOT_FOUND', 'Lesson not found.', pathOf(request));
  }),
  http.get(`${B}/content/exercises`, async ({ request }) => {
    await delay(80);
    const sp = new URL(request.url).searchParams;
    const type = sp.get('type');
    const level = sp.get('level');
    return ok(EXERCISES.filter((e) => (!type || e.type === type) && (!level || e.level === level)).map(exSummary));
  }),
  http.get(`${B}/content/exercises/:id`, async ({ request, params }) => {
    await delay(80);
    const e = EXERCISES.find((x) => x.id === params.id);
    return e ? ok(exPublic(e) as unknown as JsonBodyType) : err(404, 'NOT_FOUND', 'Exercise not found.', pathOf(request));
  }),

  // ----- Vocab -----
  http.get(`${B}/vocab/progress`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const sp = new URL(request.url).searchParams;
    const level = sp.get('level');
    const status = sp.get('status');
    const d = dataFor(u.id);
    return ok(
      WORDS.filter((w) => !level || w.level === level)
        .map((w) => progressView(w.id, d.progress[w.id]))
        .filter((p) => !status || p.status === status),
    );
  }),
  http.get(`${B}/vocab/progress/:wordId`, async ({ request, params }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const id = String(params.wordId);
    if (!WORDS.some((w) => w.id === id)) return err(404, 'NOT_FOUND', 'Word not found.', pathOf(request));
    const p = dataFor(u.id).progress[id];
    return ok({ ...progressView(id, p), history: p?.history ?? [] });
  }),
  http.post(`${B}/vocab/introduce`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const { wordIds } = (await request.json()) as { wordIds: string[] };
    if (!Array.isArray(wordIds) || wordIds.length > 20)
      return err(400, 'VALIDATION_FAILED', 'You can introduce up to 20 words at a time.', pathOf(request), { wordIds: 'max 20' });
    introduce(u, wordIds);
    save();
    const d = dataFor(u.id);
    return ok(wordIds.map((id) => progressView(id, d.progress[id])));
  }),
  http.get(`${B}/vocab/session`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const sp = new URL(request.url).searchParams;
    const size = Math.max(1, Math.min(50, Number(sp.get('size') ?? 20)));
    const focus = sp.get('focus') ?? 'MIXED';
    const level = sp.get('level');
    const d = dataFor(u.id);
    const now = Date.now();
    const pool = Object.values(d.progress).filter((p) => !level || WORDS.find((w) => w.id === p.wordId)?.level === level);
    const weak = pool.filter(isWeak).sort((a, b) => weakness(b) - weakness(a));
    const due = pool.filter((p) => Date.parse(p.dueAt) <= now).sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt) || a.box - b.box);
    const recent = pool.filter((p) => now - Date.parse(p.introducedAt) < 3 * 864e5 && statusOf(p) !== 'MASTERED');
    const chosen: { p: WP; src: 'weak' | 'due' | 'recent' | 'fill' }[] = [];
    const has = (p: WP) => chosen.some((c) => c.p.wordId === p.wordId);
    const take = (list: WP[], max: number, src: 'weak' | 'due' | 'recent' | 'fill') => {
      for (const p of list) {
        if (chosen.length >= size || max <= 0) break;
        if (!has(p)) {
          chosen.push({ p, src });
          max--;
        }
      }
    };
    if (focus === 'WEAK') take(weak, size, 'weak');
    else if (focus === 'DUE') take(due, size, 'due');
    else {
      take(weak, Math.ceil(0.3 * size), 'weak');
      take(due, size, 'due');
      take(recent, size, 'recent');
      take([...pool].sort((a, b) => a.box - b.box), size, 'fill');
      // With a tiny pool, repeat words (never twice in a row) so a session has some length.
      let guard = 0;
      while (chosen.length < Math.min(size, pool.length * 2) && guard++ < 100) {
        const p = pool[Math.floor(Math.random() * pool.length)];
        if (chosen[chosen.length - 1]?.p.wordId !== p.wordId) chosen.push({ p, src: 'fill' });
      }
    }
    const items = shuffle(chosen);
    for (let i = 1; i < items.length; i++) {
      if (items[i].p.wordId === items[i - 1].p.wordId) {
        const j = items.findIndex((x, k) => k > i && x.p.wordId !== items[i].p.wordId);
        if (j > 0) [items[i], items[j]] = [items[j], items[i]];
      }
    }
    const weakIds = new Set(weak.map((w) => w.wordId));
    return ok({
      items: items.map(({ p }) => {
        const w = WORDS.find((x) => x.id === p.wordId)!;
        return itemFor(w, modeFor(w, p, weakIds.has(p.wordId)));
      }),
      composition: {
        due: chosen.filter((c) => c.src === 'due' || c.src === 'fill').length,
        weak: chosen.filter((c) => c.src === 'weak').length,
        recent: chosen.filter((c) => c.src === 'recent').length,
      },
    });
  }),
  http.post(`${B}/vocab/answers`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const a = (await request.json()) as VocabAnswer;
    const w = WORDS.find((x) => x.id === a.wordId);
    if (!w) return err(404, 'NOT_FOUND', 'Word not found.', pathOf(request));
    const d = dataFor(u.id);
    if (!d.progress[w.id]) introduce(u, [w.id]);
    const p = d.progress[w.id];
    const wasWeak = isWeak(p);
    const res = checkVocab(w, a.mode, a.answer ?? '');
    const { promoted } = applyAnswer(p, res.correct, res.almost, a.mode, new Date());
    const xp = res.correct ? (res.almost ? 1 : 2) : 0;
    d.answers.push({ at: new Date().toISOString(), correct: res.correct, almost: res.almost });
    addXp(u, xp, 1);
    if (a.lessonDay && d.lessons[a.lessonDay]) {
      const lp = d.lessons[a.lessonDay];
      lp.quiz.total++;
      lp.quiz.correct += res.correct ? (res.almost ? 0.5 : 1) : 0;
    }
    save();
    return ok({ ...res, progress: progressView(w.id, p), promoted, becameWeak: !wasWeak && isWeak(p), xpEarned: xp });
  }),
  http.get(`${B}/vocab/weak`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const limit = Number(new URL(request.url).searchParams.get('limit') ?? 20);
    return ok(
      weakSorted(u)
        .slice(0, limit)
        .map((p) => ({ ...progressView(p.wordId, p), word: publicWord(WORDS.find((w) => w.id === p.wordId)!) })),
    );
  }),

  // ----- Explanations (spec 09): the mock has no AI, like a server without a key -----
  http.post(`${B}/explain`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const body = (await request.json()) as { kind?: string; wordId?: string; answer?: string };
    const reason = 'AI explanations are not configured on this server';
    if (body.kind === 'VOCAB') {
      const w = WORDS.find((x) => x.id === body.wordId);
      if (!w) return err(404, 'NOT_FOUND', 'Word not found.', pathOf(request));
      const target = w.article ? `${w.article} ${w.lemma}` : w.lemma;
      return ok({
        source: 'BASIC',
        cached: false,
        explanation: {
          summary: `The right answer is “${target}”.${body.answer ? ` You answered “${body.answer}”.` : ''}`,
          rule: w.article ? `German nouns come with their article. Learn “${target}” as one unit.` : null,
          examples: w.exampleDe ? [{ de: w.exampleDe, en: w.exampleEn }] : [],
          tip: w.pronunciationHint ?? null,
        },
        aiUnavailableReason: reason,
        remainingToday: null,
      });
    }
    return ok({
      source: 'BASIC',
      cached: false,
      explanation: { summary: 'Compare your answer with the correct one above.', rule: null, examples: [], tip: null },
      aiUnavailableReason: reason,
      remainingToday: null,
    });
  }),

  // ----- Exercises -----
  http.post(`${B}/exercises/:id/attempts`, async ({ request, params }) => {
    await delay(450);
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const e = EXERCISES.find((x) => x.id === params.id);
    if (!e) return err(404, 'NOT_FOUND', 'Exercise not found.', pathOf(request));
    const body = (await request.json()) as { answers: Answers; lessonDay?: number; durationSec?: number };
    if (!body?.answers || body.answers.kind !== e.type)
      return err(400, 'VALIDATION_FAILED', 'Answers do not match the exercise type.', pathOf(request));
    if (body.answers.kind === 'WRITING' && body.answers.text.length > 2000)
      return err(400, 'VALIDATION_FAILED', 'Writing is limited to 2,000 characters.', pathOf(request), { text: 'max 2000 characters' });
    const d = dataFor(u.id);
    const prev = d.attempts.filter((a) => a.exerciseId === e.id);
    const prevBest = prev.reduce((m, a) => Math.max(m, a.score), -1);
    const firstPass = !prev.some((a) => a.passed);
    const g = grade(u, e, body.answers);
    const passed = g.score >= 70;
    const xp = Math.round(g.score / 10) + (passed && firstPass ? 5 : 0);
    const result: AttemptResult = {
      attemptId: newId('att'),
      exerciseId: e.id,
      type: e.type,
      submittedAt: new Date().toISOString(),
      passed,
      isBest: g.score > prevBest,
      xpEarned: xp,
      ...g,
    };
    d.attempts.push({ ...result, durationSec: body.durationSec });
    addXp(u, xp, 0, Math.round((body.durationSec ?? 300) / 60));
    if (body.lessonDay && d.lessons[body.lessonDay]) {
      const lp = d.lessons[body.lessonDay];
      lp.exerciseScores[e.id] = Math.max(lp.exerciseScores[e.id] ?? 0, g.score);
    }
    save();
    return ok(result as unknown as JsonBodyType, 201);
  }),
  http.get(`${B}/exercises/:id/attempts`, async ({ request, params }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const list = dataFor(u.id)
      .attempts.filter((a) => a.exerciseId === params.id)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      .slice(0, 20);
    return ok(list as unknown as JsonBodyType);
  }),
  http.get(`${B}/exercises/progress`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const sp = new URL(request.url).searchParams;
    const type = sp.get('type') as ExerciseType | null;
    const level = sp.get('level') as Level | null;
    const d = dataFor(u.id);
    const out = EXERCISES.filter((e) => (!type || e.type === type) && (!level || e.level === level))
      .map((e) => {
        const at = d.attempts.filter((a) => a.exerciseId === e.id);
        if (!at.length) return null;
        const best = Math.max(...at.map((a) => a.score));
        return {
          exerciseId: e.id,
          bestScore: best,
          attempts: at.length,
          lastAttemptAt: at.map((a) => a.submittedAt).sort().at(-1)!,
          passed: best >= 70,
        };
      })
      .filter(Boolean);
    return ok(out as JsonBodyType);
  }),

  // ----- Lessons -----
  http.get(`${B}/lessons/track`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    return ok(track(u) as unknown as JsonBodyType);
  }),
  http.get(`${B}/lessons/today`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const t = track(u);
    const station =
      t.find((s) => s.status === 'IN_PROGRESS' || s.status === 'AVAILABLE') ?? t.find((s) => s.status !== 'COMPLETED') ?? t[t.length - 1];
    return ok({ station, lesson: lessonDetail(station.day) } as unknown as JsonBodyType);
  }),
  http.post(`${B}/lessons/:day/start`, async ({ request, params }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const day = Number(params.day);
    const l = lessonFor(day);
    if (!l) return err(404, 'NOT_FOUND', 'Lesson not found.', pathOf(request));
    const st = track(u).find((s) => s.day === day)!;
    if (st.status === 'LOCKED' || st.status === 'UNLOCKS_TOMORROW')
      return err(409, 'LESSON_LOCKED', st.status === 'UNLOCKS_TOMORROW' ? 'This lesson unlocks tomorrow.' : 'Finish the previous lesson first.', pathOf(request));
    const d = dataFor(u.id);
    const existing = d.lessons[day];
    const failedFinal = day === 100 && existing && Object.values(existing.steps).every(Boolean);
    if (existing && !failedFinal) {
      return ok(runView(existing, existing.completedAt ? 'COMPLETED' : 'IN_PROGRESS') as unknown as JsonBodyType);
    }
    introduce(u, l.newWordIds);
    const nowMs = Date.now();
    const candidates = Object.values(d.progress).filter((p) => !l.newWordIds.includes(p.wordId));
    const warm = [
      ...candidates.filter(isWeak).sort((a, b) => weakness(b) - weakness(a)),
      ...candidates.filter((p) => Date.parse(p.dueAt) <= nowMs),
    ];
    const warmupWordIds = [...new Set(warm.map((p) => p.wordId))].slice(0, 12);
    let exerciseIds = l.exerciseIds;
    let reviewWordIds: string[] = [];
    if (l.kind === 'REVIEW') {
      reviewWordIds = [...weakSorted(u), ...Object.values(d.progress).sort((a, b) => a.box - b.box)]
        .map((p) => p.wordId)
        .filter((x, i, a) => a.indexOf(x) === i)
        .slice(0, l.review?.weakWords ?? 25);
      const best = new Map<string, number>();
      for (const a of d.attempts) best.set(a.exerciseId, Math.max(best.get(a.exerciseId) ?? 0, a.score));
      exerciseIds = [...best.entries()].sort((a, b) => a[1] - b[1]).slice(0, 2).map(([id]) => id);
      if (exerciseIds.length < 2) exerciseIds = [...exerciseIds, ...EXERCISES.map((e) => e.id).filter((id) => !exerciseIds.includes(id))].slice(0, 2);
    }
    const wasCompleted = existing?.completedAt ? existing : null;
    const lp: LP = {
      day,
      status: 'IN_PROGRESS',
      steps: {
        warmup: (l.kind === 'REVIEW' ? reviewWordIds : warmupWordIds).length === 0,
        newWords: l.kind !== 'LEARN' || l.newWordIds.length === 0,
        grammar: l.grammarNote === null,
        exercises: exerciseIds.length === 0,
      },
      warmupWordIds: l.kind === 'REVIEW' ? reviewWordIds : warmupWordIds,
      exerciseIds,
      reviewWordIds,
      exerciseScores: {},
      quiz: { correct: 0, total: 0 },
      score: wasCompleted?.score ?? null,
      completedAt: wasCompleted?.completedAt ?? null,
      completedLocalDate: wasCompleted?.completedLocalDate ?? null,
    };
    d.lessons[day] = lp;
    save();
    return ok(runView(lp, 'IN_PROGRESS') as unknown as JsonBodyType);
  }),
  http.get(`${B}/lessons/:day/run`, async ({ request, params }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const day = Number(params.day);
    const lp = dataFor(u.id).lessons[day];
    const st = track(u).find((s) => s.day === day);
    if (!st) return err(404, 'NOT_FOUND', 'Lesson not found.', pathOf(request));
    if (!lp)
      return ok({
        day,
        status: st.status,
        steps: { warmup: false, newWords: false, grammar: false, exercises: false },
        warmupWordIds: [],
        exerciseIds: lessonFor(day)?.exerciseIds ?? [],
        reviewWordIds: [],
        exerciseScores: {},
      });
    return ok(runView(lp, st.status) as unknown as JsonBodyType);
  }),
  http.post(`${B}/lessons/:day/steps/:step`, async ({ request, params }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const day = Number(params.day);
    const step = String(params.step) as keyof LP['steps'];
    const lp = dataFor(u.id).lessons[day];
    if (!lp) return err(409, 'VALIDATION_FAILED', 'Start the lesson first.', pathOf(request));
    if (!['warmup', 'newWords', 'grammar', 'exercises'].includes(step))
      return err(400, 'VALIDATION_FAILED', 'Unknown step.', pathOf(request));
    if (step === 'exercises' && lp.exerciseIds.some((id) => lp.exerciseScores[id] === undefined))
      return err(400, 'VALIDATION_FAILED', 'Submit each exercise at least once.', pathOf(request));
    lp.steps[step] = true;
    save();
    return ok(runView(lp, 'IN_PROGRESS') as unknown as JsonBodyType);
  }),
  http.post(`${B}/lessons/:day/complete`, async ({ request, params }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const day = Number(params.day);
    const d = dataFor(u.id);
    const lp = d.lessons[day];
    if (!lp) return err(409, 'VALIDATION_FAILED', 'Start the lesson first.', pathOf(request));
    if (!Object.values(lp.steps).every(Boolean)) return err(409, 'VALIDATION_FAILED', 'Finish every step first.', pathOf(request));
    const parts = [...(lp.quiz.total ? [(100 * lp.quiz.correct) / lp.quiz.total] : []), ...lp.exerciseIds.map((id) => lp.exerciseScores[id] ?? 0)];
    const score = Math.round(parts.reduce((s, x) => s + x, 0) / Math.max(1, parts.length));
    const replay = !!lp.completedAt;
    const xp = replay ? 0 : 30 + Math.round(score / 5);
    const t = today(u);
    const isFinal = day === 100;
        if (!isFinal || score >= 70) {
      lp.status = 'COMPLETED';
      lp.score = Math.max(lp.score ?? 0, score);
      if (!replay) {
        lp.completedAt = new Date().toISOString();
        lp.completedLocalDate = t;
      }
    }
    addXp(u, xp, 0, 3);
    save();
    const next = day < 100 ? day + 1 : null;
    return ok({
      day,
      score,
      xpEarned: xp,
      streak: u.currentStreak,
      nextDay: next,
      nextUnlocksOn: next && track(u).find((s) => s.day === next)?.status === 'UNLOCKS_TOMORROW' ? shiftDate(lp.completedLocalDate ?? t, 1) : null,
      certificate: isFinal && score >= 70,
    });
  }),

  // ----- Stats -----
  http.get(`${B}/stats/overview`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const d = dataFor(u.id);
    const byStatus = { NOT_INTRODUCED: 0, LEARNING: 0, REVIEW: 0, MASTERED: 0 };
    for (const w of WORDS) byStatus[statusOf(d.progress[w.id])]++;
    const skill = (type: ExerciseType) => {
      const best = new Map<string, number>();
      for (const a of d.attempts.filter((x) => x.type === type)) best.set(a.exerciseId, Math.max(best.get(a.exerciseId) ?? 0, a.score));
      const vals = [...best.values()];
      return { avg: vals.length ? Math.round(vals.reduce((s, x) => s + x, 0) / vals.length) : 0, attempts: d.attempts.filter((x) => x.type === type).length };
    };
    const recent = d.answers.slice(-200);
    const completed = Object.values(d.lessons).filter((l) => l.completedAt).length;
    const t = today(u);
    const streakAlive = u.lastActive === t || u.lastActive === shiftDate(t, -1);
    return ok({
      xp: u.xp,
      currentStreak: streakAlive ? u.currentStreak : 0,
      longestStreak: u.longestStreak,
      lessonsCompleted: completed,
      trackPercent: completed,
      wordsByStatus: byStatus,
      dueNow: Object.values(d.progress).filter((p) => Date.parse(p.dueAt) <= Date.now()).length,
      weakCount: Object.values(d.progress).filter(isWeak).length,
      skills: {
        READING: skill('READING'),
        WRITING: skill('WRITING'),
        LISTENING: skill('LISTENING'),
        VOCAB: {
          accuracy: recent.length ? recent.reduce((s, a) => s + (a.correct ? (a.almost ? 0.5 : 1) : 0), 0) / recent.length : 0,
          answers: d.answers.length,
        },
      },
    });
  }),
  http.get(`${B}/stats/activity`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const sp = new URL(request.url).searchParams;
    const from = sp.get('from') ?? '0000-00-00';
    const to = sp.get('to') ?? '9999-99-99';
    const act = dataFor(u.id).activity;
    return ok(
      Object.entries(act)
        .filter(([date]) => date >= from && date <= to)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => ({ date, ...v })),
    );
  }),
  http.get(`${B}/stats/history`, async ({ request }) => {
    await LAT();
    const u = authUser(request);
    if (!u) return err(401, 'UNAUTHORIZED', 'Please log in.', pathOf(request));
    const sp = new URL(request.url).searchParams;
    const metric = sp.get('metric');
    const type = sp.get('type');
    const d = dataFor(u.id);
    const t = today(u);
    const days = Array.from({ length: 90 }, (_, i) => shiftDate(t, i - 89));
    if (metric === 'vocabAccuracy') {
      const by = new Map<string, { s: number; n: number }>();
      for (const a of d.answers) {
        const k = a.at.slice(0, 10);
        const e = by.get(k) ?? { s: 0, n: 0 };
        e.s += a.correct ? (a.almost ? 0.5 : 1) : 0;
        e.n++;
        by.set(k, e);
      }
      return ok(days.filter((x) => by.has(x)).map((date) => ({ date, value: Math.round((100 * by.get(date)!.s) / by.get(date)!.n) / 100 })));
    }
    if (metric === 'wordsIntroduced') {
      // cumulative: mock spreads introductions over completed lessons (≈ 4 words/lesson)
      const lessonDates = Object.values(d.lessons).filter((l) => l.completedLocalDate).map((l) => l.completedLocalDate!);
      let total = 0;
      return ok(
        days.map((date) => {
          total += lessonDates.filter((x) => x === date).length * 4;
          return { date, value: total };
        }).filter((p) => p.value > 0),
      );
    }
    if (metric === 'skillScore') {
      const at = d.attempts.filter((a) => !type || a.type === type).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
      return ok(at.map((a) => ({ date: a.submittedAt.slice(0, 10), value: a.score })));
    }
    return err(400, 'VALIDATION_FAILED', 'Unknown metric.', pathOf(request));
  }),
];

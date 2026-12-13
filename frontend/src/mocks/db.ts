/* Mock database: in-memory, persisted to localStorage so reloads keep state. */
import fixtures from './fixtures.json';
import type { AttemptResult, Settings, Level, LessonKind, ExerciseType } from '@/types/api';
import type { SeedWord, WP } from './engine';
import { applyAnswer } from './engine';

export interface SeedExercise {
  id: string;
  type: ExerciseType;
  level: Level;
  title: string;
  topic: string;
  instructions: string;
  estimatedMinutes: number;
  wordIds: string[];
  reading?: {
    passageDe: string;
    passageEn: string;
    questions: { id: string; kind: 'MCQ' | 'TRUE_FALSE'; prompt: string; options: string[]; answerIndex: number; explanation?: string }[];
  };
  listening?: {
    audioText: string;
    speechRate: number;
    items: { id: string; kind: 'DICTATION' | 'MCQ'; prompt: string; segmentText?: string; options?: string[]; acceptedAnswers?: string[]; answerIndex?: number }[];
  };
  writing?: {
    promptEn: string;
    requiredWordIds: string[];
    minWords: number;
    maxWords: number;
    minSentences: number;
    modelAnswerDe: string;
    rubricFocus: string[];
  };
}

export interface SeedLesson {
  day: number;
  level: Level;
  kind: LessonKind;
  title: string;
  theme: string;
  objectives: string[];
  newWordIds: string[];
  exerciseIds: string[];
  grammarNote: { title: string; bodyMarkdown: string; examples: { de: string; en: string }[] } | null;
  culturalTip: string | null;
  review: { weakWords: number; retakeLowestExercises: number } | null;
}

export const WORDS = fixtures.words as SeedWord[];
export const EXERCISES = fixtures.exercises as unknown as SeedExercise[];
const LESSON_FIXTURES = fixtures.lessons as unknown as SeedLesson[];
export const TRACK_META = fixtures.track as { day: number; level: Level; kind: LessonKind; title: string; theme: string }[];
export const CONTENT_VERSION = 'mock-1.0.0';

/** 5 fixture lessons; the other 95 stations are synthesized from their real titles. */
export function lessonFor(day: number): SeedLesson | null {
  const fixed = LESSON_FIXTURES.find((l) => l.day === day);
  if (fixed) return fixed;
  const meta = TRACK_META.find((m) => m.day === day);
  if (!meta) return null;
  const exIds = EXERCISES.map((e) => e.id);
  return {
    ...meta,
    objectives: meta.kind === 'REVIEW'
      ? ['Review your weakest words', 'Retake your two lowest-scoring exercises']
      : meta.kind === 'FINAL'
        ? ['Read, listen and write at B1 level', 'Earn your certificate']
        : [`Talk about ${meta.theme}`, 'Use the new words in context'],
    newWordIds: [],
    exerciseIds: meta.kind === 'FINAL' ? exIds : meta.kind === 'REVIEW' ? [] : [exIds[day % 3], exIds[(day + 1) % 3]],
    grammarNote: null,
    culturalTip: null,
    review: meta.kind === 'REVIEW' ? { weakWords: 25, retakeLowestExercises: 2 } : null,
  };
}

export interface MockUser {
  id: string;
  email: string;
  password: string;
  displayName: string;
  createdAt: string;
  settings: Settings;
  xp: number;
  currentStreak: number;
  longestStreak: number;
  lastActive: string | null;
}

export interface LP {
  day: number;
  status: 'IN_PROGRESS' | 'COMPLETED';
  steps: { warmup: boolean; newWords: boolean; grammar: boolean; exercises: boolean };
  warmupWordIds: string[];
  exerciseIds: string[];
  reviewWordIds: string[];
  exerciseScores: Record<string, number>;
  quiz: { correct: number; total: number };
  score: number | null;
  completedAt: string | null;
  completedLocalDate: string | null;
}

export interface AnswerLog {
  at: string;
  correct: boolean;
  almost: boolean;
}

export interface UserData {
  progress: Record<string, WP>;
  lessons: Record<number, LP>;
  attempts: (AttemptResult & { durationSec?: number })[];
  activity: Record<string, { xp: number; answers: number; minutes: number }>;
  answers: AnswerLog[];
}

export interface State {
  users: MockUser[];
  data: Record<string, UserData>;
}

const KEY = 'wortweg.mockdb.v1';

function emptyData(): UserData {
  return { progress: {}, lessons: {}, attempts: [], activity: {}, answers: [] };
}

function load(): State {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) return JSON.parse(raw) as State;
  } catch {
    /* ignore */
  }
  const s: State = { users: [], data: {} };
  seedDemo(s);
  return s;
}

export const db: State = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* ignore */
  }
}

export function resetDb() {
  db.users = [];
  db.data = {};
  seedDemo(db);
  save();
}

export function dataFor(userId: string): UserData {
  if (!db.data[userId]) db.data[userId] = emptyData();
  return db.data[userId];
}

export function newId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function localDateIn(tz: string, d = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function shiftDate(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// ---------- Demo account: demo@wortweg.app / wortweg123 ----------
// A learner on day 24 with history, weak words and a streak (useful for screenshots).
function seedDemo(s: State) {
  const tz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin';
    } catch {
      return 'Europe/Berlin';
    }
  })();
  const today = localDateIn(tz);
  const now = Date.now();
  const user: MockUser = {
    id: 'u_demo',
    email: 'demo@wortweg.app',
    password: 'wortweg123',
    displayName: 'Lena Fischer',
    createdAt: new Date(now - 40 * 864e5).toISOString(),
    settings: { timezone: tz, speechRate: 0.9, voiceName: null, theme: 'system', reminderTime: '19:30' },
    xp: 0,
    currentStreak: 12,
    longestStreak: 17,
    lastActive: shiftDate(today, -1),
  };
  s.users.push(user);
  const d = emptyData();
  s.data[user.id] = d;

  // Lessons 1..23 completed, one per day, ending yesterday.
  const DONE = 23;
  let rnd = 7;
  const rand = () => {
    rnd = (rnd * 9301 + 49297) % 233280;
    return rnd / 233280;
  };
  for (let day = 1; day <= DONE; day++) {
    const date = shiftDate(today, day - DONE - 1);
    const score = Math.round(62 + rand() * 36);
    const lesson = lessonFor(day)!;
    d.lessons[day] = {
      day,
      status: 'COMPLETED',
      steps: { warmup: true, newWords: true, grammar: true, exercises: true },
      warmupWordIds: [],
      exerciseIds: lesson.exerciseIds,
      reviewWordIds: [],
      exerciseScores: Object.fromEntries(lesson.exerciseIds.map((id) => [id, score])),
      quiz: { correct: 4, total: 4 },
      score,
      completedAt: `${date}T18:20:00.000Z`,
      completedLocalDate: date,
    };
  }

  // Word progress with varied histories (newest first).
  const patterns: [string, boolean[], number][] = [
    ['w-easy-001', [true, true, true, true, true], 6],
    ['w-easy-002', [true, true, true, false, true], 5],
    ['w-easy-003', [false, false, true, false, true], 1],
    ['w-easy-004', [true, true, true, true, true], 6],
    ['w-easy-005', [true, false, true, true], 3],
    ['w-easy-006', [true, true, true], 4],
    ['w-easy-008', [false, true, false, false], 1],
    ['w-easy-015', [true, true], 2],
    ['w-easy-016', [false, false, true], 1],
    ['w-easy-022', [true, false], 1],
  ];
  for (const [wordId, hist, box] of patterns) {
    const word = WORDS.find((w) => w.id === wordId)!;
    const introducedAt = new Date(now - (DONE - Math.min(word.introducedOnDay, DONE) + 1) * 864e5).toISOString();
    const p: WP = {
      wordId,
      box: 0,
      dueAt: introducedAt,
      history: [],
      consecutiveWrong: 0,
      introducedAt,
      timesSeen: 0,
      timesCorrect: 0,
      mastered: false,
    };
    // replay oldest → newest so box/consecutiveWrong are consistent
    [...hist].reverse().forEach((c, i) => {
      applyAnswer(p, c, false, i % 2 ? 'EN_TO_DE_TYPE' : 'DE_TO_EN_CHOICE', new Date(now - (hist.length - i) * 2 * 864e5));
    });
    p.box = box;
    p.dueAt = new Date(now - (box <= 2 ? 3600e3 : -box * 864e5)).toISOString();
    d.progress[wordId] = p;
  }

  // Activity for ~10 weeks with a 12-day current streak.
  for (let i = 0; i < 70; i++) {
    const date = shiftDate(today, -i - 1);
    const active = i < 12 || rand() > 0.35;
    if (!active) continue;
    const answers = Math.round(8 + rand() * 30);
    const xp = Math.round(answers * 1.6 + (rand() > 0.4 ? 40 : 0));
    d.activity[date] = { xp, answers, minutes: Math.round(8 + rand() * 22) };
    for (let k = 0; k < Math.min(answers, 14); k++) {
      const progressFactor = 0.55 + (70 - i) / 70 * 0.3;
      d.answers.push({ at: `${date}T18:${String(10 + k).padStart(2, '0')}:00.000Z`, correct: rand() < progressFactor, almost: rand() < 0.08 });
    }
  }
  user.xp = Object.values(d.activity).reduce((s, a) => s + a.xp, 0);

  // Exercise attempts
  const mk = (exerciseId: string, type: ExerciseType, score: number, daysAgo: number): AttemptResult => ({
    attemptId: newId('att'),
    exerciseId,
    type,
    submittedAt: new Date(now - daysAgo * 864e5).toISOString(),
    score,
    passed: score >= 70,
    graderType: type === 'WRITING' ? 'RUBRIC' : 'AUTO',
    isBest: false,
    itemResults: [],
    reveal: {},
    xpEarned: Math.round(score / 10),
  });
  d.attempts.push(
    mk('rd-easy-01', 'READING', 60, 30),
    mk('rd-easy-01', 'READING', 80, 22),
    mk('rd-easy-01', 'READING', 100, 9),
    mk('ls-easy-01', 'LISTENING', 54, 25),
    mk('ls-easy-01', 'LISTENING', 71, 12),
    mk('wr-easy-01', 'WRITING', 66, 20),
    mk('wr-easy-01', 'WRITING', 78, 6),
  );
}

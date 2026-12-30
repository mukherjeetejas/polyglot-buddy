// Types mirrored exactly from docs/specs/04-api-contract.md (the binding contract).
// Do not add fields here that the contract does not define.

export type Level = 'EASY' | 'MEDIUM' | 'HARD';
export type ExerciseType = 'READING' | 'WRITING' | 'LISTENING';
export type WordStatus = 'NOT_INTRODUCED' | 'LEARNING' | 'REVIEW' | 'MASTERED';
export type VocabMode = 'DE_TO_EN_CHOICE' | 'EN_TO_DE_TYPE' | 'LISTEN_TYPE' | 'ARTICLE';
export type Article = 'der' | 'die' | 'das';

export interface ApiErrorBody {
  status: number;
  error:
    | 'VALIDATION_FAILED'
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'EMAIL_TAKEN'
    | 'LESSON_LOCKED'
    | 'RATE_LIMITED'
    | 'INTERNAL'
    | string;
  message: string;
  path: string;
  timestamp: string;
  fieldErrors?: Record<string, string>;
}

export interface Word {
  id: string;
  level: Level;
  theme: string;
  lemma: string;
  article: Article | null;
  partOfSpeech: string;
  plural: string | null;
  translation: string;
  altTranslations: string[];
  ipa: string;
  pronunciationHint: string;
  exampleDe: string;
  exampleEn: string;
  introducedOnDay: number;
}

export interface Settings {
  timezone: string;
  speechRate: number;
  voiceName: string | null;
  theme: 'light' | 'dark' | 'system';
  reminderTime: string | null;
}

export interface User {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
  settings: Settings;
}

export interface WordProgressView {
  wordId: string;
  status: WordStatus;
  box: number;
  dueAt: string | null;
  recentAccuracy: number | null;
  last5: boolean[]; // newest first
  timesSeen: number;
  timesCorrect: number;
}

// ---------- Auth ----------
export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
  timezone?: string;
}
export interface LoginRequest {
  email: string;
  password: string;
}
export interface AuthResponse {
  token: string;
  user: User;
}

// ---------- Content ----------
export interface ContentVersion {
  version: string;
  counts: { words: number; exercises: number; lessons: number };
}

export interface LessonSummary {
  day: number;
  level: Level;
  kind: LessonKind;
  title: string;
  theme: string;
  newWordCount: number;
  exerciseTypes: ExerciseType[];
}
export type LessonKind = 'LEARN' | 'REVIEW' | 'FINAL';

export interface ExerciseSummary {
  id: string;
  type: ExerciseType;
  level: Level;
  title: string;
  topic: string;
  estimatedMinutes: number;
}

export interface GrammarNote {
  title: string;
  bodyMarkdown: string;
  examples: { de: string; en: string }[];
}

export interface LessonDetail {
  day: number;
  level: Level;
  kind: LessonKind;
  title: string;
  theme: string;
  objectives: string[];
  newWords: Word[];
  exercises: ExerciseSummary[];
  grammarNote: GrammarNote | null;
  culturalTip: string | null;
  review: { weakWords: number; retakeLowestExercises: number } | null;
}

export interface ReadingQuestion {
  id: string;
  kind: 'MCQ' | 'TRUE_FALSE';
  prompt: string;
  options: string[];
}
export interface ListeningItem {
  id: string;
  kind: 'DICTATION' | 'MCQ';
  prompt: string;
  segmentText?: string;
  options?: string[];
}
export interface RequiredWord {
  id: string;
  lemma: string;
  translation: string;
}

export interface ExercisePublic {
  id: string;
  type: ExerciseType;
  level: Level;
  title: string;
  topic: string;
  instructions: string;
  estimatedMinutes: number;
  wordIds: string[];
  reading?: { passageDe: string; questions: ReadingQuestion[] };
  listening?: {
    audioText: string; // needed for TTS; UI must hide it until submit
    speechRate: number;
    items: ListeningItem[];
  };
  writing?: {
    promptEn: string;
    requiredWords: RequiredWord[];
    minWords: number;
    maxWords: number;
    minSentences: number;
    rubricFocus: string[];
  };
}

// ---------- Vocabulary ----------
export interface WordHistoryEntry {
  at: string;
  correct: boolean;
  almost: boolean;
  mode: VocabMode;
}
export type WordProgressDetail = WordProgressView & { history: WordHistoryEntry[] };
export type WeakWord = WordProgressView & { word: Word };

export interface VocabItem {
  itemId: string;
  wordId: string;
  mode: VocabMode;
  prompt: string; // DE lemma, EN translation, or '' for LISTEN_TYPE
  ttsText?: string; // LISTEN_TYPE: text to speak
  options?: string[]; // DE_TO_EN_CHOICE (4 options) / ARTICLE (['der','die','das'])
}
export interface VocabSession {
  items: VocabItem[];
  composition: { due: number; weak: number; recent: number };
}
export type VocabFocus = 'MIXED' | 'WEAK' | 'DUE';

export interface VocabAnswer {
  wordId: string;
  mode: VocabMode;
  answer: string;
  responseMs: number;
  lessonDay?: number;
}
export interface VocabAnswerResult {
  correct: boolean;
  almost: boolean;
  expected: string;
  note?: string;
  progress: WordProgressView;
  promoted: boolean;
  becameWeak: boolean;
  xpEarned: number;
}

// ---------- Explanations ("Why was I wrong?", spec 09) ----------
export type ExplainRequest =
  | { kind: 'VOCAB'; wordId: string; mode: VocabMode; answer: string }
  | { kind: 'EXERCISE'; attemptId: string; itemId: string };
export interface ExplanationExample {
  de: string;
  en: string;
}
export interface Explanation {
  summary: string;
  rule: string | null;
  examples: ExplanationExample[];
  tip: string | null;
}
export interface ExplainResult {
  source: 'AI' | 'BASIC';
  cached: boolean;
  explanation: Explanation;
  aiUnavailableReason?: string;
  remainingToday: number | null;
}

// ---------- Exercises ----------
export type Answers =
  | { kind: 'READING'; choices: Record<string, number> }
  | { kind: 'LISTENING'; responses: Record<string, string | number> }
  | { kind: 'WRITING'; text: string };

export interface AttemptRequest {
  answers: Answers;
  lessonDay?: number;
  durationSec?: number;
}

export interface RubricCriterion {
  key: string;
  label: string;
  score: number;
  max: number;
  comment: string;
}
export type IssueCategory = 'GRAMMAR' | 'SPELLING' | 'WORD_CHOICE' | 'WORD_ORDER' | 'STYLE';
export interface AiIssue {
  original: string;
  correction: string;
  explanation: string;
  category: IssueCategory;
}
export interface WritingFeedback {
  rubric: { criteria: RubricCriterion[] };
  ai?: { correctedText: string; summary: string; issues: AiIssue[] };
  aiUnavailableReason?: string;
}
export interface ItemResult {
  id: string;
  correct: boolean;
  score: number;
  given: string;
  expected: string;
  explanation?: string;
}
export interface AttemptResult {
  attemptId: string;
  exerciseId: string;
  type: ExerciseType;
  submittedAt: string;
  score: number;
  passed: boolean;
  graderType: 'AUTO' | 'RUBRIC' | 'RUBRIC+AI';
  isBest: boolean;
  itemResults: ItemResult[];
  reveal: { passageEn?: string; audioText?: string; modelAnswerDe?: string };
  writingFeedback?: WritingFeedback;
  xpEarned: number;
}

export interface ExerciseProgress {
  exerciseId: string;
  bestScore: number;
  attempts: number;
  lastAttemptAt: string;
  passed: boolean;
}

// ---------- Lessons / track ----------
export type StationStatus = 'LOCKED' | 'UNLOCKS_TOMORROW' | 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETED';
export type LessonStep = 'warmup' | 'newWords' | 'grammar' | 'exercises';

export interface TrackStation {
  day: number;
  level: Level;
  kind: string;
  title: string;
  status: StationStatus;
  score: number | null;
  completedAt: string | null;
  unlocksOn: string | null; // local date
}
export interface TodayResponse {
  station: TrackStation;
  lesson: LessonDetail;
}
export interface LessonRun {
  day: number;
  status: StationStatus;
  steps: Record<LessonStep, boolean>;
  warmupWordIds: string[];
  exerciseIds: string[];
  reviewWordIds: string[];
  exerciseScores: Record<string, number>;
}
export interface LessonCompletion {
  day: number;
  score: number;
  xpEarned: number;
  streak: number;
  nextDay: number | null;
  nextUnlocksOn: string | null;
  certificate: boolean;
}

// ---------- Stats ----------
export interface SkillAvg {
  avg: number;
  attempts: number;
}
export interface StatsOverview {
  xp: number;
  currentStreak: number;
  longestStreak: number;
  lessonsCompleted: number;
  trackPercent: number;
  wordsByStatus: Record<WordStatus, number>;
  dueNow: number;
  weakCount: number;
  skills: {
    READING: SkillAvg;
    WRITING: SkillAvg;
    LISTENING: SkillAvg;
    VOCAB: { accuracy: number; answers: number };
  };
}
export interface ActivityDay {
  date: string;
  xp: number;
  answers: number;
  minutes: number;
}
export type HistoryMetric = 'vocabAccuracy' | 'wordsIntroduced' | 'skillScore';
export interface HistoryPoint {
  date: string;
  value: number;
}

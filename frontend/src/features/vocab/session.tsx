import { useState } from 'react';
import { motion } from 'framer-motion';
import { Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { VocabAnswerResult, VocabItem, Word } from '@/types/api';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { VocabItemCard } from './VocabItemCard';
import { EASE } from '@/lib/motion';

export interface SessionOutcome {
  results: VocabAnswerResult[];
  accuracy: number; // 0..1 (almost = 0.5, display only)
  promoted: number;
  becameWeak: number;
  xp: number;
}

export function summarize(results: VocabAnswerResult[]): SessionOutcome {
  const val = results.reduce((s, r) => s + (r.correct ? (r.almost ? 0.5 : 1) : 0), 0);
  return {
    results,
    accuracy: results.length ? val / results.length : 0,
    promoted: results.filter((r) => r.promoted).length,
    becameWeak: results.filter((r) => r.becameWeak).length,
    xp: results.reduce((s, r) => s + r.xpEarned, 0),
  };
}

/** Plays a list of vocab items one per screen, then calls onFinish. */
export function VocabRunner({
  items,
  words,
  lessonDay,
  onFinish,
  onProgress,
}: {
  items: VocabItem[];
  words: Map<string, Word>;
  lessonDay?: number;
  onFinish: (o: SessionOutcome) => void;
  onProgress?: (done: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<VocabAnswerResult[]>([]);
  const item = items[index];
  if (!item) return null;
  return (
    <div>
      <div className="mb-4 flex gap-1" aria-hidden>
        {items.map((it, i) => (
          <span
            key={it.itemId}
            className="h-1.5 flex-1 rounded-full transition-colors duration-300"
            style={{
              background:
                i < results.length
                  ? results[i].correct
                    ? results[i].almost
                      ? 'var(--senf)'
                      : 'var(--tanne)'
                    : 'var(--die)'
                  : i === index
                    ? 'var(--ink-3)'
                    : 'var(--rule)',
            }}
          />
        ))}
      </div>
      <motion.div key={item.itemId} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22, ease: EASE }}>
        <VocabItemCard
          item={item}
          word={words.get(item.wordId)}
          lessonDay={lessonDay}
          position={{ index, total: items.length }}
          onNext={(r) => {
            const next = [...results, r];
            setResults(next);
            onProgress?.(next.length);
            if (index + 1 >= items.length) onFinish(summarize(next));
            else setIndex(index + 1);
          }}
        />
      </motion.div>
    </div>
  );
}

export function SessionSummary({ outcome, title = 'Gut gemacht!' }: { outcome: SessionOutcome; title?: string }) {
  const score = Math.round(outcome.accuracy * 100);
  return (
    <div className="flex flex-col items-center text-center">
      <ScoreRing score={score} label="Accuracy" size={150} />
      <h2 lang="de" className="display mt-6 text-[40px] text-ink">
        {title}
      </h2>
      <p className="mt-2 text-[15px] text-ink-2">
        {outcome.results.length} answers · <span className="num">+{outcome.xp} XP</span>
      </p>
      <dl className="mt-7 grid w-full max-w-md grid-cols-3 gap-3">
        <Stat icon={<Target size={16} />} label="Accuracy" value={`${score}%`} />
        <Stat icon={<TrendingUp size={16} />} label="Promoted" value={outcome.promoted} tone="var(--tanne)" />
        <Stat icon={<TrendingDown size={16} />} label="Now weak" value={outcome.becameWeak} tone={outcome.becameWeak ? 'var(--die)' : undefined} />
      </dl>
    </div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number | string; tone?: string }) {
  return (
    <div className="rounded-[14px] border border-rule bg-card p-4">
      <dt className="flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-3-text">
        <span aria-hidden style={{ color: tone }}>
          {icon}
        </span>
        {label}
      </dt>
      <dd className="num mt-1.5 text-[24px] font-bold text-ink">{value}</dd>
    </div>
  );
}

/** Client-built quiz for a lesson's new words. Options are public content; the server grades. */
export function buildNewWordQuiz(newWords: Word[], all: Word[]): VocabItem[] {
  const items: VocabItem[] = [];
  const pool = all.length >= 4 ? all : newWords;
  newWords.forEach((w, i) => {
    const sameLevel = pool.filter((x) => x.id !== w.id && x.translation !== w.translation);
    const preferred = sameLevel.filter((x) => x.partOfSpeech === w.partOfSpeech && x.level === w.level);
    const distractors = pickN(preferred.length >= 3 ? preferred : sameLevel, 3, i).map((x) => x.translation);
    items.push({
      itemId: `quiz-${w.id}-choice`,
      wordId: w.id,
      mode: 'DE_TO_EN_CHOICE',
      prompt: w.article ? `${w.article} ${w.lemma}` : w.lemma,
      options: shuffleSeeded([w.translation, ...distractors], i + 1),
    });
  });
  newWords
    .filter((w) => w.article)
    .forEach((w) => items.push({ itemId: `quiz-${w.id}-article`, wordId: w.id, mode: 'ARTICLE', prompt: w.lemma, options: ['der', 'die', 'das'] }));
  return items;
}

/** Warm-up: typing items for due/weak words. */
export function buildWarmup(words: Word[]): VocabItem[] {
  return words.map((w, i) => ({
    itemId: `warm-${w.id}-${i}`,
    wordId: w.id,
    mode: i % 3 === 2 ? 'LISTEN_TYPE' : 'EN_TO_DE_TYPE',
    prompt: i % 3 === 2 ? '' : w.translation,
    ...(i % 3 === 2 ? { ttsText: w.article ? `${w.article} ${w.lemma}` : w.lemma } : {}),
  }));
}

function pickN<T>(xs: T[], n: number, seed: number): T[] {
  return shuffleSeeded(xs, seed + 7).slice(0, n);
}

function shuffleSeeded<T>(xs: T[], seed: number): T[] {
  const a = [...xs];
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { ArrowRight, Check, CornerDownLeft, Headphones, TrendingDown, TrendingUp, Volume2, X } from 'lucide-react';
import type { Article, VocabAnswerResult, VocabItem, Word } from '@/types/api';
import { useAnswerVocab } from '@/api/vocab';
import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Kbd } from '@/components/ui/Card';
import { GermanInput } from '@/components/ui/GermanInput';
import { articleColor } from '@/components/ui/German';
import { PlayButtons } from '@/components/ui/Audio';
import { WhyWrong } from '@/components/WhyWrong';
import { useHotkey, useSpeaker } from '@/lib/hooks';
import { EASE } from '@/lib/motion';

const MODE_LABEL: Record<VocabItem['mode'], { de: string; en: string }> = {
  DE_TO_EN_CHOICE: { de: 'Was bedeutet das?', en: 'Choose the meaning' },
  ARTICLE: { de: 'Der, die oder das?', en: 'Pick the article' },
  EN_TO_DE_TYPE: { de: 'Auf Deutsch, bitte', en: 'Type the German (with the article for nouns)' },
  LISTEN_TYPE: { de: 'Hör zu und schreib', en: 'Listen, then type what you hear' },
};

/** Renders "der Name" with the article colored. */
export function GermanPrompt({ text, className }: { text: string; className?: string }) {
  const m = /^(der|die|das)\s+(.+)$/i.exec(text.trim());
  if (!m) return <span lang="de" className={className}>{text}</span>;
  const art = m[1].toLowerCase() as Article;
  return (
    <span lang="de" className={className}>
      <span style={{ color: articleColor(art) }}>{m[1]}</span> {m[2]}
    </span>
  );
}

export interface VocabItemCardProps {
  item: VocabItem;
  word?: Word;
  lessonDay?: number;
  /** Called when the learner continues past the feedback. */
  onNext: (result: VocabAnswerResult) => void;
  position?: { index: number; total: number };
}

export function VocabItemCard({ item, word, lessonDay, onNext, position }: VocabItemCardProps) {
  const answer = useAnswerVocab();
  const { say } = useSpeaker();
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const [result, setResult] = useState<VocabAnswerResult | null>(null);
  const started = useRef(performance.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const typing = item.mode === 'EN_TO_DE_TYPE' || item.mode === 'LISTEN_TYPE';
  const audioText = item.ttsText ?? (word ? (word.article ? `${word.article} ${word.lemma}` : word.lemma) : item.prompt);

  // New item → reset & autoplay for listening.
  useEffect(() => {
    started.current = performance.now();
    if (item.mode === 'LISTEN_TYPE' && item.ttsText) void say(item.ttsText);
    if (typing) requestAnimationFrame(() => inputRef.current?.focus());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.itemId]);

  useEffect(() => {
    if (result) requestAnimationFrame(() => continueRef.current?.focus());
  }, [result]);

  const submit = (value: string) => {
    if (result || answer.isPending) return;
    setChosen(value);
    answer.mutate(
      {
        wordId: item.wordId,
        mode: item.mode,
        answer: value,
        responseMs: Math.round(performance.now() - started.current),
        ...(lessonDay ? { lessonDay } : {}),
      },
      { onSuccess: (r) => setResult(r) },
    );
  };

  const onForm = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) submit(text);
  };

  // 1–4 pick options
  useHotkey(
    (e) => !result && !!item.options && /^[1-4]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey,
    (e) => {
      const opt = item.options?.[Number(e.key) - 1];
      if (opt) submit(opt);
    },
  );
  // Space replays audio (outside text fields)
  useHotkey(
    (e) => e.key === ' ' && (item.mode === 'LISTEN_TYPE' || !!result),
    () => void say(result ? stripArticleHint(result.expected, word) : audioText),
  );
  // Enter continues after feedback
  useHotkey(
    (e) => e.key === 'Enter' && !!result,
    () => result && onNext(result),
    { allowInInputs: true },
  );

  const label = MODE_LABEL[item.mode];
  const tone = result ? (result.correct ? (result.almost ? 'almost' : 'right') : 'wrong') : null;

  return (
    <div className="relative">
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3.5 sm:px-7">
          <div className="min-w-0">
            <p lang="de" className="truncate text-[14px] font-bold text-ink">
              {label.de}
            </p>
            <p className="truncate text-[12px] text-ink-3-text">{label.en}</p>
          </div>
          {position && (
            <span className="num shrink-0 text-[13px] font-bold text-ink-3-text">
              {position.index + 1} / {position.total}
            </span>
          )}
        </div>

        <div className="px-5 pb-7 pt-8 sm:px-8 sm:pt-10">
          {/* Prompt */}
          <div className="text-center">
            {item.mode === 'LISTEN_TYPE' ? (
              <button
                type="button"
                onClick={() => void say(audioText)}
                aria-label="Play the word again"
                className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-ink text-paper shadow-lift transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
              >
                <Headphones size={34} aria-hidden />
              </button>
            ) : (
              <p className="font-display text-[40px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[54px]">
                {item.mode === 'EN_TO_DE_TYPE' ? <span>{item.prompt}</span> : <GermanPrompt text={item.prompt} />}
              </p>
            )}
            {item.mode === 'DE_TO_EN_CHOICE' && word?.ipa && <p className="ipa mt-2 text-[15px]">{word.ipa}</p>}
            {item.mode === 'LISTEN_TYPE' && (
              <p className="mt-4 text-[13px] text-ink-3-text">
                Press <Kbd>Space</Kbd> with an empty field to replay
              </p>
            )}
            {(item.mode === 'DE_TO_EN_CHOICE' || item.mode === 'ARTICLE') && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => void say(audioText)}
                  aria-label={`Play ${item.prompt}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold text-ink-3-text hover:bg-paper-2 hover:text-ink"
                >
                  <Volume2 size={16} aria-hidden /> Hören
                </button>
              </div>
            )}
          </div>

          {/* Answer area */}
          <div className="mt-8">
            {item.options && item.mode === 'ARTICLE' && (
              <div className="grid grid-cols-3 gap-3" role="group" aria-label="Articles">
                {item.options.map((o, i) => (
                  <OptionButton
                    key={o}
                    n={i + 1}
                    label={o}
                    lang="de"
                    color={articleColor(o as Article)}
                    big
                    state={optionState(o, chosen, result)}
                    disabled={!!result || answer.isPending}
                    onClick={() => submit(o)}
                  />
                ))}
              </div>
            )}
            {item.options && item.mode === 'DE_TO_EN_CHOICE' && (
              <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label="Options">
                {item.options.map((o, i) => (
                  <OptionButton
                    key={o}
                    n={i + 1}
                    label={o}
                    state={optionState(o, chosen, result)}
                    disabled={!!result || answer.isPending}
                    onClick={() => submit(o)}
                  />
                ))}
              </div>
            )}
            {typing && (
              <form onSubmit={onForm} className="mx-auto max-w-[480px]">
                <label htmlFor={`ans-${item.itemId}`} className="sr-only">
                  Your answer in German
                </label>
                <GermanInput
                  ref={inputRef}
                  id={`ans-${item.itemId}`}
                  size="lg"
                  value={text}
                  onValueChange={setText}
                  disabled={!!result}
                  placeholder={item.mode === 'EN_TO_DE_TYPE' && word?.article ? 'der / die / das …' : 'Auf Deutsch …'}
                  className="text-center"
                  onKeyDown={(e) => {
                    if (e.key === ' ' && item.mode === 'LISTEN_TYPE' && text === '') {
                      e.preventDefault();
                      void say(audioText);
                    }
                  }}
                />
                {!result && (
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => submit(text)}
                      className="min-h-[44px] rounded-[10px] px-2 text-[13px] font-bold text-ink-3-text hover:text-ink"
                      disabled={answer.isPending}
                    >
                      I don’t know
                    </button>
                    <Button type="submit" disabled={!text.trim()} loading={answer.isPending} iconRight={<CornerDownLeft size={15} />}>
                      Prüfen
                    </Button>
                  </div>
                )}
              </form>
            )}
            {answer.isError && (
              <p role="alert" className="mt-4 text-center text-[13px] font-medium text-die-ink">
                {isApiError(answer.error) ? answer.error.message : 'Could not check that answer.'}{' '}
                <button type="button" className="underline" onClick={() => chosen !== null && (answer.reset(), setChosen(null))}>
                  Try again
                </button>
              </p>
            )}
            {item.options && !result && (
              <p className="mt-5 hidden text-center text-[12px] text-ink-3-text sm:block">
                Press <Kbd>1</Kbd>–<Kbd>{item.options.length}</Kbd> to answer
              </p>
            )}
          </div>
        </div>

        <AnimatePresence>
          {result && tone && (
            <motion.div
              key="fb"
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE }}
              className={clsx('border-t border-rule px-5 py-5 sm:px-8', tone === 'right' ? 'tint-tanne' : tone === 'almost' ? 'tint-senf' : 'tint-die')}
              role="status"
              aria-live="polite"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-card"
                    style={{ background: tone === 'right' ? 'var(--tanne)' : tone === 'almost' ? 'var(--senf)' : 'var(--die)' }}
                    aria-hidden
                  >
                    {tone === 'wrong' ? <X size={18} strokeWidth={3} /> : <Check size={18} strokeWidth={3} />}
                  </span>
                  <div className="min-w-0">
                    <p lang="de" className="font-display text-[22px] font-semibold text-ink">
                      {tone === 'right' ? 'Richtig!' : tone === 'almost' ? 'Fast richtig.' : 'Nicht ganz.'}
                    </p>
                    {(tone !== 'right' || item.mode === 'LISTEN_TYPE') && (
                      <p className="mt-0.5 text-[15px] text-ink-2">
                        {tone === 'right' ? 'It was ' : 'Answer: '}
                        <GermanPrompt text={result.expected} className="font-bold text-ink" />
                      </p>
                    )}
                    {result.note && <p className="mt-1 text-[14px] font-bold text-ink">{result.note}</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {result.promoted && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-[12px] font-bold text-tanne">
                          <TrendingUp size={13} aria-hidden /> Moved up a level
                        </span>
                      )}
                      {result.becameWeak && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-[12px] font-bold text-die-ink">
                          <TrendingDown size={13} aria-hidden /> Added to words to revisit
                        </span>
                      )}
                      {result.xpEarned > 0 && (
                        <span className="num inline-flex items-center rounded-full bg-card px-2.5 py-1 text-[12px] font-bold text-ink-2">+{result.xpEarned} XP</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <PlayButtons text={stripArticleHint(result.expected, word)} size="sm" showSlow={false} label="the answer" />
                  <Button ref={continueRef} variant="ink" onClick={() => onNext(result)} iconRight={<ArrowRight size={16} />} data-testid="vocab-continue">
                    Weiter
                  </Button>
                </div>
              </div>
              {tone !== 'right' && (
                <WhyWrong
                  key={item.itemId}
                  className="mt-4"
                  request={{ kind: 'VOCAB', wordId: item.wordId, mode: item.mode, answer: chosen ?? '' }}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function stripArticleHint(expected: string, word?: Word) {
  if (word) return word.article ? `${word.article} ${word.lemma}` : word.lemma;
  return expected;
}

type OptState = 'idle' | 'chosen-right' | 'chosen-wrong' | 'answer' | 'muted';

function optionState(o: string, chosen: string | null, result: VocabAnswerResult | null): OptState {
  if (!result) return chosen === o ? 'chosen-right' : 'idle';
  const isExpected = result.expected === o || result.expected.toLowerCase().startsWith(`${o.toLowerCase()} `);
  if (chosen === o) return result.correct ? 'chosen-right' : 'chosen-wrong';
  if (isExpected) return 'answer';
  return 'muted';
}

function OptionButton({
  n,
  label,
  state,
  onClick,
  disabled,
  color,
  big,
  lang,
}: {
  n: number;
  label: string;
  state: OptState;
  onClick: () => void;
  disabled?: boolean;
  color?: string;
  big?: boolean;
  lang?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-state={state}
      className={clsx(
        'group relative flex w-full items-center gap-3 rounded-[14px] border text-left transition-[border-color,background-color,transform,opacity] duration-200',
        big ? 'min-h-[76px] justify-center' : 'min-h-[60px] px-4',
        state === 'idle' && 'border-rule bg-card hover:-translate-y-[1px] hover:border-ink-3',
        state === 'chosen-right' && 'border-tanne tint-tanne',
        state === 'chosen-wrong' && 'border-die tint-die',
        state === 'answer' && 'border-tanne tint-tanne',
        state === 'muted' && 'border-rule bg-card opacity-50',
      )}
    >
      <span
        className={clsx(
          'num grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border border-rule bg-paper text-[12px] font-bold text-ink-3-text',
          big && 'absolute left-3 top-3 h-6 w-6 text-[11px]',
        )}
        aria-hidden
      >
        {n}
      </span>
      <span lang={lang} className={clsx('font-bold', big ? 'font-display text-[28px]' : 'text-[16px] text-ink')} style={color ? { color } : undefined}>
        {label}
      </span>
      {(state === 'answer' || state === 'chosen-right') && disabled && (
        <Check size={18} className="ml-auto text-tanne" aria-hidden style={big ? { position: 'absolute', right: 12, top: 12 } : undefined} />
      )}
    </button>
  );
}

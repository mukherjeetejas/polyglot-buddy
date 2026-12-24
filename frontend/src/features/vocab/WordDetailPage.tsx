import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, GraduationCap, Mic, Square, X } from 'lucide-react';
import { useWord } from '@/api/content';
import { useIntroduceWords, useWordProgress } from '@/api/vocab';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { GermanWord, Last5Dots, LevelBadge, StatusPill } from '@/components/ui/German';
import { PlayButtons } from '@/components/ui/Audio';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { formatDate, pct, posLabel, capitalize, scoreInk } from '@/lib/format';
import { isRecognitionSupported, listen, type ListenHandle } from '@/lib/speech';
import { looseKey } from '@/lib/normalize';
import { useDocumentTitle } from '@/lib/hooks';
import type { VocabMode, Word } from '@/types/api';

const MODE_SHORT: Record<VocabMode, string> = {
  DE_TO_EN_CHOICE: 'Meaning',
  EN_TO_DE_TYPE: 'Typing',
  LISTEN_TYPE: 'Listening',
  ARTICLE: 'Article',
};

export function WordDetailPage() {
  const { id } = useParams();
  const word = useWord(id);
  const prog = useWordProgress(id);
  const introduce = useIntroduceWords();
  const toast = useToast();
  useDocumentTitle(word.data?.lemma ?? 'Wort');

  if (word.isLoading)
    return (
      <div className="space-y-5">
        <Skeleton className="h-5 w-24" />
        <Skeleton rounded="lg" className="h-[320px]" />
      </div>
    );
  if (word.isError || !word.data) return <ErrorState error={word.error} onRetry={() => void word.refetch()} />;
  const w = word.data;
  const p = prog.data;
  const spoken = w.article ? `${w.article} ${w.lemma}` : w.lemma;

  return (
    <div className="mx-auto max-w-[880px]">
      <Link to="/app/words" className="mb-6 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> Wörter
      </Link>

      <Card className="overflow-hidden">
        <div className="p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <LevelBadge level={w.level} long />
            <span className="text-ink-3" aria-hidden>·</span>
            <span className="text-[12px] font-bold text-ink-3-text">{posLabel(w.partOfSpeech)}</span>
            <span className="text-ink-3" aria-hidden>·</span>
            <span className="text-[12px] font-bold text-ink-3-text">{capitalize(w.theme)}</span>
            <span className="text-ink-3" aria-hidden>·</span>
            <span className="text-[12px] font-bold text-ink-3-text">Tag {w.introducedOnDay}</span>
          </div>
          <h1 className="mt-5 font-display text-[54px] font-semibold leading-[1.02] tracking-[-0.025em] text-ink sm:text-[76px]">
            <GermanWord word={w} />
          </h1>
          {w.plural && (
            <p lang="de" className="mt-2 text-[16px] text-ink-2">
              Plural: <span className="font-bold text-ink">{w.plural}</span>
            </p>
          )}
          <p className="mt-4 text-[22px] text-ink">{w.translation}</p>
          {w.altTranslations.length > 0 && <p className="mt-1 text-[14px] text-ink-3-text">also: {w.altTranslations.join(', ')}</p>}

          <div className="mt-6 flex flex-col gap-4 rounded-[16px] bg-paper-2 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="ipa text-[20px]">{w.ipa}</p>
              <p className="mt-1 text-[14px] text-ink-2">{w.pronunciationHint}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PlayButtons text={spoken} label={w.lemma} />
              <SayIt word={w} />
            </div>
          </div>

          <figure className="mt-8 border-l-[3px] pl-5" style={{ borderColor: w.article ? `var(--${w.article})` : 'var(--rule)' }}>
            <blockquote lang="de" className="german-serif text-[21px] leading-[1.5] text-ink">
              {w.exampleDe}
            </blockquote>
            <figcaption className="mt-1.5 text-[15px] text-ink-3-text">{w.exampleEn}</figcaption>
            <div className="mt-3">
              <PlayButtons text={w.exampleDe} label="the example sentence" size="sm" />
            </div>
          </figure>
        </div>

        <div className="border-t border-rule bg-[color-mix(in_srgb,var(--paper-2)_45%,var(--card))] p-6 sm:px-10">
          {prog.isLoading ? (
            <Skeleton className="h-16" />
          ) : p && p.status !== 'NOT_INTRODUCED' ? (
            <div className="grid gap-6 sm:grid-cols-4">
              <div>
                <p className="smallcaps">Status</p>
                <div className="mt-2">
                  <StatusPill status={p.status} />
                </div>
              </div>
              <div>
                <p className="smallcaps">Last 5 · newest left</p>
                <div className="mt-2.5">
                  <Last5Dots last5={p.last5} />
                </div>
              </div>
              <div>
                <p className="smallcaps">Recent accuracy</p>
                <p className="num mt-1 text-[24px] font-bold" style={{ color: p.recentAccuracy === null ? 'var(--ink-3-text)' : scoreInk(p.recentAccuracy * 100) }}>
                  {pct(p.recentAccuracy)}
                </p>
              </div>
              <div>
                <p className="smallcaps">Seen · right</p>
                <p className="num mt-1 text-[24px] font-bold text-ink">
                  {p.timesSeen} <span className="text-ink-3" aria-hidden>·</span> {p.timesCorrect}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[15px] text-ink-2">
                You haven’t met this word yet. It arrives on <span className="font-bold text-ink">Tag {w.introducedOnDay}</span>, or add it now.
              </p>
              <Button
                icon={<GraduationCap size={16} />}
                loading={introduce.isPending}
                onClick={() =>
                  introduce.mutate([w.id], {
                    onSuccess: () => toast({ title: `${w.lemma} added to your words`, tone: 'success' }),
                  })
                }
              >
                Learn this word
              </Button>
            </div>
          )}
        </div>
      </Card>

      {p?.history && p.history.length > 0 && (
        <Card className="mt-6 p-6">
          <h2 lang="de" className="text-[20px] text-ink">
            Verlauf <span className="smallcaps ml-2 align-middle">history</span>
          </h2>
          <ol className="mt-4 divide-y divide-[var(--rule)]">
            {p.history.map((h, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5 text-[14px]">
                <span
                  className="grid h-6 w-6 place-items-center rounded-full text-card"
                  style={{ background: h.correct ? (h.almost ? 'var(--senf)' : 'var(--tanne)') : 'var(--die)' }}
                  aria-label={h.correct ? (h.almost ? 'almost' : 'right') : 'wrong'}
                >
                  {h.correct ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
                </span>
                <span className="flex-1 text-ink-2">{MODE_SHORT[h.mode]}</span>
                <span className="num text-ink-3-text">{formatDate(h.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}

/** Optional "Say it": practice only, never scored. Hidden when unsupported. */
function SayIt({ word }: { word: Word }) {
  const [state, setState] = useState<'idle' | 'listening' | 'done' | 'error'>('idle');
  const [transcript, setTranscript] = useState('');
  const [handle, setHandle] = useState<ListenHandle | null>(null);
  if (!isRecognitionSupported()) return null;
  const match = transcript && looseKey(transcript).includes(looseKey(word.lemma));
  const start = () => {
    setTranscript('');
    setState('listening');
    const h = listen({
      onInterim: setTranscript,
      onResult: (t) => {
        setTranscript(t);
        setState('done');
      },
      onError: () => setState('error'),
      onEnd: () => setState((s) => (s === 'listening' ? 'done' : s)),
    });
    if (!h) setState('error');
    setHandle(h);
  };
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={state === 'listening' ? () => handle?.stop() : start}
        aria-label={state === 'listening' ? 'Stop listening' : `Say ${word.lemma} out loud`}
        className="inline-flex h-11 items-center gap-1.5 rounded-full border border-rule bg-card px-4 text-[13px] font-bold text-ink-2 hover:border-ink-3 hover:text-ink"
      >
        {state === 'listening' ? <Square size={13} fill="currentColor" className="text-signal" /> : <Mic size={15} />}
        {state === 'listening' ? 'Listening…' : 'Say it'}
      </button>
      {(state === 'done' || state === 'listening') && transcript && (
        <span role="status" className="text-[13px]">
          <span lang="de" className="font-bold text-ink">
            „{transcript}“
          </span>{' '}
          {state === 'done' && <span className={match ? 'text-tanne' : 'text-die-ink'}>{match ? '· match' : '· try again'}</span>}
        </span>
      )}
      {state === 'error' && <span className="text-[13px] text-ink-3-text">Microphone unavailable.</span>}
    </span>
  );
}

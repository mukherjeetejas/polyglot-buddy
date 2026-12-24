import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { RotateCcw } from 'lucide-react';
import { useVocabSession } from '@/api/vocab';
import { useWordMap } from '@/api/content';
import { keys } from '@/api/keys';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Kbd, PageHeader } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { useDocumentTitle } from '@/lib/hooks';
import type { VocabFocus } from '@/types/api';
import { SessionSummary, VocabRunner, type SessionOutcome } from './session';

const FOCI: { key: VocabFocus; de: string; en: string }[] = [
  { key: 'MIXED', de: 'Gemischt', en: 'Mixed' },
  { key: 'WEAK', de: 'Schwach', en: 'Weak words' },
  { key: 'DUE', de: 'Fällig', en: 'Due now' },
];

export function PracticePage() {
  useDocumentTitle('Üben');
  const [params, setParams] = useSearchParams();
  const focus = (FOCI.find((f) => f.key === params.get('focus'))?.key ?? 'MIXED') as VocabFocus;
  const qc = useQueryClient();
  const [round, setRound] = useState(0);
  const session = useVocabSession(20, focus);
  const words = useWordMap();
  const [outcome, setOutcome] = useState<SessionOutcome | null>(null);

  const restart = () => {
    setOutcome(null);
    qc.removeQueries({ queryKey: keys.vocab.session(20, focus) });
    setRound((r) => r + 1);
    void session.refetch();
  };

  return (
    <div className="mx-auto max-w-[760px]">
      <PageHeader de="Üben" en="Vocabulary practice">
        <div className="flex rounded-[14px] border border-rule bg-card p-1" role="tablist" aria-label="Focus">
          {FOCI.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={focus === f.key}
              onClick={() => {
                setOutcome(null);
                setParams(f.key === 'MIXED' ? {} : { focus: f.key }, { replace: true });
              }}
              className={clsx(
                'min-h-[40px] rounded-[10px] px-3.5 text-[13px] font-bold transition-colors',
                focus === f.key ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink',
              )}
            >
              <span lang="de">{f.de}</span>
            </button>
          ))}
        </div>
      </PageHeader>

      {session.isLoading || words.isLoading ? (
        <Skeleton rounded="lg" className="h-[440px]" />
      ) : session.isError ? (
        <ErrorState error={session.error} onRetry={() => void session.refetch()} />
      ) : outcome ? (
        <div className="card px-6 py-10">
          <SessionSummary outcome={outcome} />
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button icon={<RotateCcw size={16} />} onClick={restart}>
              Noch eine Runde
            </Button>
            <ButtonLink to="/app" variant="secondary">
              Zu Heute
            </ButtonLink>
          </div>
        </div>
      ) : !session.data?.items.length ? (
        <div className="card">
          <EmptyState
            title={focus === 'WEAK' ? 'Keine schwachen Wörter.' : focus === 'DUE' ? 'Nothing is due right now.' : 'No words to practise yet.'}
            action={
              focus === 'MIXED' ? (
                <ButtonLink to="/app">Start today’s lesson</ButtonLink>
              ) : (
                <ButtonLink to="/app/practice" variant="secondary">
                  Practise a mixed round
                </ButtonLink>
              )
            }
          >
            {focus === 'MIXED'
              ? 'Words join your practice pool when a lesson introduces them, or when you pick “Learn these” in the word list.'
              : 'Nice. Come back later, or practise a mixed round now.'}
          </EmptyState>
        </div>
      ) : (
        <>
          <p className="mb-4 text-[13px] text-ink-3-text">
            {session.data.composition.weak > 0 && <span className="font-bold text-die-ink">{session.data.composition.weak} weak</span>}
            {session.data.composition.weak > 0 && ' · '}
            {session.data.composition.due} due · {session.data.composition.recent} recent
          </p>
          <VocabRunner key={`${focus}-${round}`} items={session.data.items} words={words.map} onFinish={setOutcome} />
          <p className="mt-6 hidden items-center justify-center gap-4 text-[12px] text-ink-3-text sm:flex">
            <span>
              <Kbd>Enter</Kbd> submit / continue
            </span>
            <span>
              <Kbd>1</Kbd>–<Kbd>4</Kbd> choose
            </span>
            <span>
              <Kbd>Space</Kbd> replay
            </span>
            <span>
              <Kbd>Ctrl</Kbd> <Kbd>.</Kbd> umlauts
            </span>
          </p>
        </>
      )}
    </div>
  );
}

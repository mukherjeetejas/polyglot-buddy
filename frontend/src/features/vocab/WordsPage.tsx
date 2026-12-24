import { useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { GraduationCap, Search, Zap } from 'lucide-react';
import { useWords } from '@/api/content';
import { useIntroduceWords, useVocabProgress, useWeakWords } from '@/api/vocab';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, PageHeader, SectionHeading } from '@/components/ui/Card';
import { ArticleChip, Last5Dots, LevelBadge, StatusPill } from '@/components/ui/German';
import { SpeakIcon } from '@/components/ui/Audio';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { looseKey } from '@/lib/normalize';
import { capitalize, posLabel } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';
import type { Level, Word, WordProgressView } from '@/types/api';
import { WeakWordsList } from '@/features/dashboard/widgets';

type StatusFilter = 'ALL' | 'NEW' | 'LEARNING' | 'REVIEW' | 'MASTERED' | 'NOT_INTRODUCED';
const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'NEW', label: 'New' },
  { key: 'LEARNING', label: 'Learning' },
  { key: 'REVIEW', label: 'Review' },
  { key: 'MASTERED', label: 'Mastered' },
  { key: 'NOT_INTRODUCED', label: 'Not introduced' },
];
const PAGE = 60;

const EMPTY_PROGRESS = (wordId: string): WordProgressView => ({
  wordId,
  status: 'NOT_INTRODUCED',
  box: 0,
  dueAt: null,
  recentAccuracy: null,
  last5: [],
  timesSeen: 0,
  timesCorrect: 0,
});

export function WordsPage() {
  useDocumentTitle('Wörter');
  const words = useWords();
  const progress = useVocabProgress();
  const weak = useWeakWords(6);
  const introduce = useIntroduceWords();
  const toast = useToast();

  const [q, setQ] = useState('');
  const query = useDeferredValue(q);
  const [level, setLevel] = useState<Level | 'ALL'>('ALL');
  const [theme, setTheme] = useState('ALL');
  const [pos, setPos] = useState('ALL');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const progressMap = useMemo(() => new Map((progress.data ?? []).map((p) => [p.wordId, p])), [progress.data]);
  const themes = useMemo(() => [...new Set((words.data ?? []).map((w) => w.theme))].sort(), [words.data]);
  const poses = useMemo(() => [...new Set((words.data ?? []).map((w) => w.partOfSpeech))].sort(), [words.data]);

  const filtered = useMemo(() => {
    const k = looseKey(query);
    return (words.data ?? []).filter((w) => {
      const p = progressMap.get(w.id) ?? EMPTY_PROGRESS(w.id);
      if (level !== 'ALL' && w.level !== level) return false;
      if (theme !== 'ALL' && w.theme !== theme) return false;
      if (pos !== 'ALL' && w.partOfSpeech !== pos) return false;
      if (status === 'NEW' && !(p.status === 'LEARNING' && p.timesSeen === 0)) return false;
      if (status !== 'ALL' && status !== 'NEW' && p.status !== status) return false;
      if (k) {
        const hay = [w.lemma, w.translation, ...w.altTranslations, w.plural ?? ''].map(looseKey);
        if (!hay.some((h) => h.includes(k))) return false;
      }
      return true;
    });
  }, [words.data, progressMap, level, theme, pos, status, query]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else if (n.size < 20) n.add(id);
      else toast({ title: 'Up to 20 words at a time', tone: 'error' });
      return n;
    });

  const learn = () => {
    const ids = [...selected];
    introduce.mutate(ids, {
      onSuccess: () => {
        toast({ title: `${ids.length} word${ids.length === 1 ? '' : 's'} added`, description: 'They’re now in your practice pool.', tone: 'success' });
        setSelected(new Set());
      },
      onError: (e) => toast({ title: 'Could not add words', description: (e as Error).message, tone: 'error' }),
    });
  };

  const loading = words.isLoading || progress.isLoading;

  return (
    <div>
      <PageHeader de="Wörter" en={`${words.data?.length ?? 450} words · A1 to B1`}>
        <ButtonLink to="/app/practice" icon={<Zap size={16} />}>
          Üben
        </ButtonLink>
      </PageHeader>

      {weak.data && weak.data.length > 0 && (
        <Card className="mb-8 p-6">
          <SectionHeading
            de="Schwache Wörter"
            en="Words to revisit"
            action={
              <ButtonLink to="/app/practice?focus=WEAK" variant="secondary" size="sm">
                Practise these
              </ButtonLink>
            }
          />
          <div className="mt-3 grid gap-x-8 md:grid-cols-2">
            <WeakWordsList words={weak.data.slice(0, 3)} compact />
            <WeakWordsList words={weak.data.slice(3, 6)} compact />
          </div>
        </Card>
      )}

      {/* Filters */}
      <div className="sticky top-14 z-20 -mx-4 mb-4 border-b border-rule bg-[color-mix(in_srgb,var(--paper)_92%,transparent)] px-4 py-3 backdrop-blur-md sm:-mx-8 sm:px-8 md:top-0">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative block flex-1">
            <span className="sr-only">Search in German or English</span>
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setLimit(PAGE);
              }}
              placeholder="Suchen · search German or English"
              spellCheck={false}
              autoCapitalize="off"
              className="h-11 w-full rounded-[12px] border border-rule bg-card pl-10 pr-3 text-[15px] text-ink placeholder:text-ink-3-text focus:border-ink-3 focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Select label="Level" value={level} onChange={(v) => setLevel(v as Level | 'ALL')} options={[['ALL', 'All levels'], ['EASY', 'A1 · Easy'], ['MEDIUM', 'A2 · Medium'], ['HARD', 'B1 · Hard']]} />
            <Select label="Theme" value={theme} onChange={setTheme} options={[['ALL', 'All themes'], ...themes.map((t) => [t, capitalize(t)] as [string, string])]} />
            <Select label="Part of speech" value={pos} onChange={setPos} options={[['ALL', 'All types'], ...poses.map((p) => [p, posLabel(p)] as [string, string])]} />
          </div>
        </div>
        <div className="scroll-thin -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="radiogroup" aria-label="My status">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s.key}
              role="radio"
              aria-checked={status === s.key}
              onClick={() => {
                setStatus(s.key);
                setLimit(PAGE);
              }}
              className={clsx(
                'h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-bold transition-colors',
                status === s.key ? 'border-ink bg-ink text-paper' : 'border-rule bg-card text-ink-2 hover:border-ink-3',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {selected.size > 0 && (
        <div className="card sticky bottom-20 z-20 mb-4 flex items-center justify-between gap-3 p-3 pl-5 md:bottom-4">
          <span className="text-[14px] font-bold text-ink">
            <span className="num">{selected.size}</span> selected <span className="font-medium text-ink-3-text">(max 20)</span>
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button size="sm" icon={<GraduationCap size={16} />} onClick={learn} loading={introduce.isPending}>
              Learn these
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : words.isError ? (
        <ErrorState error={words.error} onRetry={() => void words.refetch()} />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState title="Keine Treffer.">No words match these filters. Try a different spelling, or clear a filter.</EmptyState>
        </Card>
      ) : (
        <>
          <p className="num mb-3 text-[13px] text-ink-3-text">
            {filtered.length} {filtered.length === 1 ? 'word' : 'words'}
          </p>
          <WordTable words={filtered.slice(0, limit)} progress={progressMap} selected={selected} onToggle={toggle} />
          <WordCards words={filtered.slice(0, limit)} progress={progressMap} selected={selected} onToggle={toggle} />
          {filtered.length > limit && (
            <div className="mt-6 flex justify-center">
              <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
                Show more ({filtered.length - limit})
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 appearance-none rounded-[12px] border border-rule bg-card pl-3.5 pr-9 text-[14px] font-bold text-ink-2 focus:border-ink-3 focus:outline-none"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-3" width="12" height="12" viewBox="0 0 12 12" aria-hidden>
        <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
    </label>
  );
}

interface ListProps {
  words: Word[];
  progress: Map<string, WordProgressView>;
  selected: Set<string>;
  onToggle: (id: string) => void;
}

function SelectBox({ word, p, selected, onToggle }: { word: Word; p: WordProgressView; selected: boolean; onToggle: () => void }) {
  if (p.status !== 'NOT_INTRODUCED') return <span className="inline-block w-5" aria-hidden />;
  return (
    <input
      type="checkbox"
      checked={selected}
      onChange={onToggle}
      aria-label={`Select ${word.lemma} to learn`}
      className="h-5 w-5 cursor-pointer rounded accent-[var(--signal)]"
    />
  );
}

function WordTable({ words, progress, selected, onToggle }: ListProps) {
  return (
    <div className="card hidden overflow-hidden md:block">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-rule bg-paper-2 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-3-text">
            <th scope="col" className="w-10 py-3 pl-5">
              <span className="sr-only">Select</span>
            </th>
            <th scope="col" className="w-16 py-3">Art.</th>
            <th scope="col" className="py-3">Wort</th>
            <th scope="col" className="py-3">English</th>
            <th scope="col" className="py-3">Level</th>
            <th scope="col" className="py-3">Status</th>
            <th scope="col" className="py-3">Last 5</th>
            <th scope="col" className="w-12 py-3 pr-3">
              <span className="sr-only">Play</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {words.map((w) => {
            const p = progress.get(w.id) ?? EMPTY_PROGRESS(w.id);
            return (
              <tr key={w.id} className="group border-b border-rule last:border-0 hover:bg-[color-mix(in_srgb,var(--paper-2)_55%,transparent)]">
                <td className="py-2 pl-5">
                  <SelectBox word={w} p={p} selected={selected.has(w.id)} onToggle={() => onToggle(w.id)} />
                </td>
                <td className="py-2">
                  <ArticleChip article={w.article} />
                </td>
                <td className="py-2 pr-4">
                  <Link to={`/app/words/${w.id}`} lang="de" className="block py-1.5 text-[16px] font-bold text-ink hover:text-signal-ink">
                    {w.lemma}
                    {w.plural && <span className="ml-2 text-[12px] font-medium text-ink-3-text">pl. {w.plural.replace(/^die\s+/, '')}</span>}
                  </Link>
                </td>
                <td className="max-w-[260px] truncate py-2 pr-4 text-[14px] text-ink-2">{w.translation}</td>
                <td className="py-2 pr-4">
                  <LevelBadge level={w.level} />
                </td>
                <td className="py-2 pr-4">
                  <StatusPill status={p.status} />
                </td>
                <td className="py-2 pr-4">
                  <Last5Dots last5={p.last5} size="sm" />
                </td>
                <td className="py-1 pr-3">
                  <SpeakIcon text={w.article ? `${w.article} ${w.lemma}` : w.lemma} label={w.lemma} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function WordCards({ words, progress, selected, onToggle }: ListProps) {
  return (
    <ul className="space-y-2 md:hidden">
      {words.map((w) => {
        const p = progress.get(w.id) ?? EMPTY_PROGRESS(w.id);
        return (
          <li key={w.id} className="card flex items-center gap-3 p-3 pl-4">
            <SelectBox word={w} p={p} selected={selected.has(w.id)} onToggle={() => onToggle(w.id)} />
            <Link to={`/app/words/${w.id}`} className="min-w-0 flex-1 py-1">
              <span className="flex items-center gap-2">
                <ArticleChip article={w.article} className={w.article ? '' : 'hidden'} />
                <span lang="de" className="truncate text-[16px] font-bold text-ink">
                  {w.lemma}
                </span>
              </span>
              <span className="mt-0.5 block truncate text-[13px] text-ink-3-text">{w.translation}</span>
              <span className="mt-2 flex items-center gap-3">
                <StatusPill status={p.status} />
                <Last5Dots last5={p.last5} size="sm" />
              </span>
            </Link>
            <SpeakIcon text={w.article ? `${w.article} ${w.lemma}` : w.lemma} label={w.lemma} />
          </li>
        );
      })}
    </ul>
  );
}

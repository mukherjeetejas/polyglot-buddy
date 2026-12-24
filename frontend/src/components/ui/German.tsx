import clsx from 'clsx';
import type { Article, Level, Word, WordStatus } from '@/types/api';
import { LEVEL_LABEL, STATUS_LABEL } from '@/lib/format';

export const articleColor = (a: Article | null | undefined) => (a ? `var(--${a}-ink)` : 'var(--ink)');

/** The noun's article in its color. Color is never the only signal: the text is always there. */
export function ArticleText({ article, className }: { article: Article; className?: string }) {
  return (
    <span lang="de" className={clsx('font-bold', className)} style={{ color: articleColor(article) }}>
      {article}
    </span>
  );
}

export function ArticleChip({ article, className }: { article: Article | null; className?: string }) {
  if (!article) return <span className={clsx('muted text-[12px]', className)}>–</span>;
  return (
    <span
      lang="de"
      className={clsx(
        'inline-flex h-6 min-w-[38px] items-center justify-center rounded-full px-2 text-[12px] font-bold',
        className,
      )}
      style={{
        color: articleColor(article),
        background: `color-mix(in srgb, ${articleColor(article)} 13%, var(--card))`,
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${articleColor(article)} 30%, transparent)`,
      }}
    >
      {article}
    </span>
  );
}

/** "der Name": article colored, lemma in ink. */
export function GermanWord({
  word,
  className,
  articleClassName,
  hideArticle,
}: {
  word: Pick<Word, 'article' | 'lemma'>;
  className?: string;
  articleClassName?: string;
  hideArticle?: boolean;
}) {
  return (
    <span lang="de" className={className}>
      {word.article && !hideArticle && (
        <>
          <ArticleText article={word.article} className={articleClassName} />{' '}
        </>
      )}
      <span>{word.lemma}</span>
    </span>
  );
}

const STATUS_STYLE: Record<WordStatus, { fg: string; bg: string }> = {
  NOT_INTRODUCED: { fg: 'var(--ink-3-text)', bg: 'var(--paper-2)' },
  LEARNING: { fg: 'var(--ink)', bg: 'color-mix(in srgb, var(--senf) 22%, var(--card))' },
  REVIEW: { fg: 'var(--ink)', bg: 'color-mix(in srgb, var(--der) 16%, var(--card))' },
  MASTERED: { fg: 'var(--card)', bg: 'var(--tanne)' },
};

export function StatusPill({ status, className }: { status: WordStatus; className?: string }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={clsx('inline-flex h-6 items-center rounded-full px-2.5 text-[11.5px] font-bold tracking-[0.01em]', className)}
      style={{ color: s.fg, background: s.bg }}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function LevelBadge({ level, className, long }: { level: Level; className?: string; long?: boolean }) {
  const l = LEVEL_LABEL[level];
  return (
    <span className={clsx('inline-flex items-center gap-1.5 text-[12px] font-bold text-ink-2', className)}>
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} aria-hidden />
      <span className="num">{l.cefr}</span>
      {long && <span className="font-medium text-ink-3-text">· {l.name}</span>}
    </span>
  );
}

/**
 * The last 5 answers as dots, newest on the LEFT. Hollow = no answer yet.
 * Reused in the word browser, word detail and weak-words list.
 */
export function Last5Dots({ last5, size = 'md', className }: { last5: boolean[]; size?: 'sm' | 'md'; className?: string }) {
  const slots = Array.from({ length: 5 }, (_, i) => (i < last5.length ? last5[i] : null));
  const desc =
    last5.length === 0
      ? 'No answers yet'
      : `Last ${last5.length} answers, newest first: ${last5.map((c) => (c ? 'right' : 'wrong')).join(', ')}`;
  const d = size === 'sm' ? 8 : 10;
  return (
    <span role="img" aria-label={desc} title={desc} className={clsx('inline-flex items-center gap-[5px]', className)}>
      {slots.map((s, i) => (
        <span
          key={i}
          className="rounded-full"
          style={{
            width: d,
            height: d,
            background: s === null ? 'transparent' : s ? 'var(--tanne)' : 'var(--die)',
            boxShadow: s === null ? 'inset 0 0 0 1.5px var(--rule)' : undefined,
            opacity: s === null ? 1 : 1 - i * 0.09,
          }}
        />
      ))}
    </span>
  );
}

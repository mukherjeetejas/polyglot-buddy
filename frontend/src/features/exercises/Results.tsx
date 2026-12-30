import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { Award, Check, ChevronDown, Info, Sparkles, X } from 'lucide-react';
import type { AiIssue, AttemptResult, IssueCategory } from '@/types/api';
import { ScoreRing, Bar } from '@/components/ui/ScoreRing';
import { scoreColor, scoreInk } from '@/lib/format';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { EASE } from '@/lib/motion';
import { WhyWrong } from '@/components/WhyWrong';

const GRADER: Record<AttemptResult['graderType'], string> = {
  AUTO: 'Auto-graded',
  RUBRIC: 'Rubric',
  'RUBRIC+AI': 'Rubric + AI feedback',
};

/** Score header: ring, pass state, XP, best. */
export function ResultHeader({ result, firstPass }: { result: AttemptResult; firstPass: boolean }) {
  return (
    <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      {firstPass && <Confetti />}
      <ScoreRing score={result.score} size={132} />
      <div className="text-center sm:text-left">
        <p className="smallcaps">{GRADER[result.graderType]}</p>
        <h2 lang="de" className="display mt-1.5 text-[38px] text-ink">
          {result.passed ? (result.score >= 90 ? 'Ausgezeichnet!' : 'Bestanden!') : 'Fast geschafft.'}
        </h2>
        <p className="mt-1.5 text-[15px] text-ink-2">
          {result.passed ? 'You passed (70 or more).' : 'You need 70 to pass. Retry as often as you like.'}
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
          <span className="num inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold text-ink" style={{ background: 'color-mix(in srgb, var(--senf) 22%, var(--card))' }}>
            <Sparkles size={13} className="text-senf" aria-hidden /> +{result.xpEarned} XP
          </span>
          {result.isBest && (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-paper-2 px-3 text-[13px] font-bold text-ink-2">
              <Award size={13} aria-hidden /> New best
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function ItemResults({ result, prompts }: { result: AttemptResult; prompts: Record<string, string> }) {
  if (!result.itemResults.length) return null;
  return (
    <ol className="space-y-3">
      {result.itemResults.map((r, i) => (
        <li key={r.id} className={clsx('rounded-[14px] border p-4', r.correct ? 'border-rule bg-card' : 'border-rule tint-die')}>
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-card"
              style={{ background: r.correct ? 'var(--tanne)' : r.score > 0 ? 'var(--senf)' : 'var(--die)' }}
              aria-label={r.correct ? 'correct' : 'incorrect'}
            >
              {r.correct ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-ink">
                <span className="num text-ink-3-text">{i + 1}. </span>
                <span lang="de">{prompts[r.id] ?? ''}</span>
              </p>
              <dl className="mt-1.5 grid gap-1 text-[14px]">
                {!r.correct && (
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0 text-ink-3-text">You</dt>
                    <dd lang="de" className="text-ink-2 line-through decoration-[var(--die)] decoration-2">
                      {r.given || '—'}
                    </dd>
                  </div>
                )}
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-ink-3-text">{r.correct ? 'Answer' : 'Correct'}</dt>
                  <dd lang="de" className="font-bold text-ink">
                    {r.expected}
                  </dd>
                </div>
                {r.score > 0 && r.score < 1 && (
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0 text-ink-3-text">Match</dt>
                    <dd className="num font-bold" style={{ color: scoreInk(r.score * 100) }}>
                      {Math.round(r.score * 100)}%
                    </dd>
                  </div>
                )}
              </dl>
              {r.explanation && <p className="mt-2 text-[13.5px] text-ink-2">{r.explanation}</p>}
              {!r.correct && result.type !== 'WRITING' && (
                <WhyWrong
                  key={`${result.attemptId}-${r.id}`}
                  className="mt-3"
                  request={{ kind: 'EXERCISE', attemptId: result.attemptId, itemId: r.id }}
                />
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Reveal({ label, children, defaultOpen = false }: { label: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-[14px] border border-rule bg-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left text-[14px] font-bold text-ink"
      >
        {label}
        <ChevronDown size={17} className={clsx('text-ink-3 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>
      {open && <div className="border-t border-rule px-4 py-4">{children}</div>}
    </div>
  );
}

const CAT: Record<IssueCategory, string> = {
  GRAMMAR: 'Grammar',
  SPELLING: 'Spelling',
  WORD_CHOICE: 'Word choice',
  WORD_ORDER: 'Word order',
  STYLE: 'Style',
};

/** Rubric bars + AI inline corrections (strikethrough red → green insert). */
export function WritingFeedbackView({ result, text }: { result: AttemptResult; text: string }) {
  const fb = result.writingFeedback;
  if (!fb) return null;
  return (
    <div className="space-y-6">
      <section>
        <h3 className="smallcaps mb-3">Bewertung · rubric</h3>
        <ul className="space-y-3.5">
          {fb.rubric.criteria.map((c) => (
            <li key={c.key}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="text-[14px] font-bold text-ink">{c.label}</span>
                <span className="num text-[13px] font-bold" style={{ color: scoreInk((c.score / c.max) * 100) }}>
                  {c.score} / {c.max}
                </span>
              </div>
              <Bar value={c.score} max={c.max} label={`${c.label}: ${c.score} of ${c.max}`} color={scoreColor((c.score / c.max) * 100)} />
              {c.comment && <p className="mt-1 text-[13px] text-ink-3-text">{c.comment}</p>}
            </li>
          ))}
        </ul>
      </section>

      {fb.ai ? (
        <section>
          <h3 className="smallcaps mb-3">Korrekturen · corrections</h3>
          <p className="mb-3 text-[14.5px] text-ink-2">{fb.ai.summary}</p>
          <div className="rounded-[14px] border border-rule bg-paper p-4 sm:p-5">
            <InlineCorrections text={text} issues={fb.ai.issues} />
          </div>
          {fb.ai.issues.length > 0 && (
            <ul className="mt-4 space-y-2.5">
              {fb.ai.issues.map((i, k) => (
                <li key={k} className="flex gap-3 text-[14px]">
                  <span className="mt-0.5 shrink-0 rounded-full bg-paper-2 px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-ink-3-text">{CAT[i.category]}</span>
                  <span className="text-ink-2">
                    <del lang="de" className="text-die-ink decoration-2">
                      {i.original}
                    </del>{' '}
                    →{' '}
                    <ins lang="de" className="font-bold text-tanne no-underline">
                      {i.correction}
                    </ins>
                    <span className="block text-[13px] text-ink-3-text">{i.explanation}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        fb.aiUnavailableReason && (
          <p className="flex items-start gap-2 rounded-[12px] bg-paper-2 p-3 text-[13px] text-ink-2">
            <Info size={15} className="mt-0.5 shrink-0 text-ink-3" aria-hidden />
            Detailed AI corrections aren’t available right now ({fb.aiUnavailableReason}). Your score uses the rubric.
          </p>
        )
      )}
    </div>
  );
}

/** Renders the learner's text with each issue's `original` struck through and `correction` inserted. */
export function InlineCorrections({ text, issues }: { text: string; issues: AiIssue[] }) {
  const parts = useMemo(() => {
    type Part = { t: string } | { del: string; ins: string };
    const out: Part[] = [];
    let rest = text;
    const ordered = issues
      .map((i) => ({ i, at: text.indexOf(i.original) }))
      .filter((x) => x.i.original && x.at >= 0)
      .sort((a, b) => a.at - b.at);
    let cursor = 0;
    for (const { i } of ordered) {
      const at = rest.indexOf(i.original);
      if (at < 0) continue;
      if (at > 0) out.push({ t: rest.slice(0, at) });
      out.push({ del: i.original, ins: i.correction });
      rest = rest.slice(at + i.original.length);
      cursor++;
    }
    if (rest) out.push({ t: rest });
    void cursor;
    return out;
  }, [text, issues]);
  return (
    <p lang="de" className="german-serif whitespace-pre-wrap text-[18px] leading-[1.75] text-ink">
      {parts.map((p, k) =>
        'del' in p ? (
          <span key={k}>
            <del className="rounded-[3px] px-0.5 text-die-ink decoration-2" style={{ background: 'color-mix(in srgb, var(--die) 10%, transparent)' }}>
              {p.del}
            </del>
            <ins className="rounded-[3px] px-0.5 font-semibold text-tanne no-underline" style={{ background: 'color-mix(in srgb, var(--tanne) 12%, transparent)' }}>
              {p.ins}
            </ins>
          </span>
        ) : (
          <span key={k}>{p.t}</span>
        ),
      )}
    </p>
  );
}

/** Subtle 1-second confetti, first-time pass only; disabled with reduced motion. */
export function Confetti() {
  const reduced = usePrefersReducedMotion();
  const bits = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        x: (Math.random() - 0.5) * 360,
        y: -60 - Math.random() * 140,
        r: Math.random() * 360,
        c: ['var(--signal)', 'var(--senf)', 'var(--tanne)', 'var(--der)'][i % 4],
        w: 5 + Math.random() * 4,
      })),
    [],
  );
  if (reduced) return null;
  return (
    <div className="pointer-events-none absolute left-[66px] top-[66px] z-10" aria-hidden>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute block rounded-[2px]"
          style={{ width: b.w, height: b.w * 0.45, background: b.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 160], opacity: [1, 1, 0], rotate: b.r }}
          transition={{ duration: 1, ease: EASE }}
        />
      ))}
    </div>
  );
}

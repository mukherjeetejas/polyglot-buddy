import { HelpCircle, Lightbulb, Sparkles } from 'lucide-react';
import type { ExplainRequest } from '@/types/api';
import { useExplain } from '@/api/explain';
import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { PlayButtons } from '@/components/ui/Audio';

/**
 * "Warum? · Why was I wrong?" (spec 09 §2). Nothing is requested until the learner taps the button.
 * The server answers with an AI explanation (shared cache, daily limit) or a basic one from content.
 */
export function WhyWrong({ request, className }: { request: ExplainRequest; className?: string }) {
  const explain = useExplain();
  const res = explain.data;

  if (!res) {
    return (
      <div className={className}>
        <Button
          variant="secondary"
          size="sm"
          icon={<HelpCircle size={15} aria-hidden />}
          loading={explain.isPending}
          onClick={() => explain.mutate(request)}
          data-testid="why-wrong"
        >
          <span lang="de">Warum?</span>
          <span className="font-medium text-ink-3-text">Why was I wrong?</span>
        </Button>
        {explain.isError && (
          <p role="alert" className="mt-2 text-[13px] font-medium text-die-ink">
            {isApiError(explain.error) ? explain.error.message : 'Could not load an explanation.'}
          </p>
        )}
      </div>
    );
  }

  const e = res.explanation;
  return (
    <div className={className} data-testid="why-wrong-panel">
      <div className="rounded-[14px] border border-rule bg-card p-4 text-left">
        <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-3-text">
          {res.source === 'AI' ? (
            <>
              <Sparkles size={12} className="text-senf" aria-hidden /> AI explanation
            </>
          ) : (
            <>
              <HelpCircle size={12} aria-hidden /> Explanation
            </>
          )}
        </p>
        <p className="text-[15px] text-ink">{e.summary}</p>
        {e.rule && <p className="mt-2 text-[14px] text-ink-2">{e.rule}</p>}
        {e.examples.length > 0 && (
          <ul className="mt-3 space-y-2">
            {e.examples.map((x, i) => (
              <li key={i} className="flex items-start justify-between gap-3 rounded-[10px] bg-paper-2 px-3 py-2">
                <span className="min-w-0">
                  <span lang="de" className="block font-semibold text-ink">
                    {x.de}
                  </span>
                  <span className="block text-[13px] text-ink-3-text">{x.en}</span>
                </span>
                <PlayButtons text={x.de} size="sm" showSlow={false} label="the example" />
              </li>
            ))}
          </ul>
        )}
        {e.tip && (
          <p className="mt-3 flex items-start gap-2 text-[13.5px] text-ink-2">
            <Lightbulb size={15} className="mt-0.5 shrink-0 text-senf" aria-hidden />
            {e.tip}
          </p>
        )}
        {res.source === 'BASIC' && res.aiUnavailableReason && (
          <p className="mt-3 text-[12px] text-ink-3-text">AI explanation unavailable: {res.aiUnavailableReason}</p>
        )}
      </div>
    </div>
  );
}

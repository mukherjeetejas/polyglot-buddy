import { useMemo, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check, Plus } from 'lucide-react';
import type { Word, WordProgressView } from '@/types/api';
import { buildFormIndex, lookupToken, tokenize } from '@/lib/normalize';
import { GermanWord } from '@/components/ui/German';
import { PlayButtons } from '@/components/ui/Audio';
import { Button } from '@/components/ui/Button';
import { useIntroduceWords } from '@/api/vocab';
import { useToast } from '@/components/ui/Toast';

/**
 * A German passage where every word that exists in the word list (by lemma / forms)
 * is tappable and opens a popover with translation, IPA, play and "Add to my words".
 */
export function ReadingPassage({ text, words, progress }: { text: string; words: Word[]; progress: Map<string, WordProgressView> }) {
  const index = useMemo(() => buildFormIndex(words), [words]);
  const tokens = useMemo(() => tokenize(text), [text]);
  const paragraphs = useMemo(() => {
    // keep paragraphs if the passage has blank lines
    const out: typeof tokens[] = [[]];
    for (const t of tokens) {
      if (!t.isWord && /\n\s*\n/.test(t.text)) {
        const [a, ...rest] = t.text.split(/\n\s*\n/);
        out[out.length - 1].push({ text: a, isWord: false });
        out.push([{ text: rest.join(' '), isWord: false }]);
      } else out[out.length - 1].push(t);
    }
    return out;
  }, [tokens]);

  return (
    <div lang="de" className="german-serif text-[18px] leading-[1.75] text-ink md:text-[19px] md:leading-[1.65]">
      {paragraphs.map((para, pi) => (
        <p key={pi} className="mb-4 last:mb-0">
          {para.map((t, i) => {
            if (!t.isWord) return <span key={i}>{t.text}</span>;
            const w = lookupToken(index, t.text);
            if (!w) return <span key={i}>{t.text}</span>;
            return <WordPop key={i} token={t.text} word={w} progress={progress.get(w.id)} />;
          })}
        </p>
      ))}
    </div>
  );
}

function WordPop({ token, word, progress }: { token: string; word: Word; progress?: WordProgressView }) {
  const [open, setOpen] = useState(false);
  const introduce = useIntroduceWords();
  const toast = useToast();
  const known = progress && progress.status !== 'NOT_INTRODUCED';
  const color = word.article ? `var(--${word.article})` : 'var(--ink-3)';
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="rounded-[4px] px-[1px] text-left underline decoration-dotted decoration-[1.5px] underline-offset-[5px] transition-colors hover:bg-paper-2 data-[state=open]:bg-paper-2"
          style={{ textDecorationColor: color }}
          aria-label={`${token}: show meaning of ${word.lemma}`}
        >
          {token}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          sideOffset={6}
          collisionPadding={12}
          className="card z-50 w-[290px] p-4 font-sans outline-none"
        >
          <p className="font-display text-[26px] font-semibold leading-tight text-ink">
            <GermanWord word={word} />
          </p>
          <p className="ipa mt-1 text-[14px]">{word.ipa}</p>
          <p className="mt-2 text-[15px] text-ink">{word.translation}</p>
          {word.plural && <p lang="de" className="mt-0.5 text-[13px] text-ink-3-text">pl. {word.plural}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <PlayButtons text={word.article ? `${word.article} ${word.lemma}` : word.lemma} label={word.lemma} size="sm" />
          </div>
          <div className="mt-3 border-t border-rule pt-3">
            {known ? (
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-tanne">
                <Check size={14} aria-hidden /> In your words
              </p>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                icon={<Plus size={15} />}
                loading={introduce.isPending}
                onClick={() =>
                  introduce.mutate([word.id], {
                    onSuccess: () => {
                      toast({ title: `${word.lemma} added to your words`, tone: 'success' });
                      setOpen(false);
                    },
                  })
                }
              >
                Add to my words
              </Button>
            )}
          </div>
          <Popover.Arrow className="fill-[var(--card)]" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

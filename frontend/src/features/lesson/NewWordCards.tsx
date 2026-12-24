import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';
import type { Word } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Kbd } from '@/components/ui/Card';
import { GermanWord, LevelBadge } from '@/components/ui/German';
import { PlayButtons } from '@/components/ui/Audio';
import { posLabel } from '@/lib/format';
import { useHotkey, useSpeaker } from '@/lib/hooks';
import { EASE } from '@/lib/motion';

/** Intro cards: large lemma with colored article, IPA, play / slow, example; flip for English. */
export function NewWordCards({ words, onDone }: { words: Word[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const { say } = useSpeaker();
  const w = words[i];
  const spoken = w.article ? `${w.article} ${w.lemma}` : w.lemma;
  const last = i === words.length - 1;
  const next = () => {
    setFlipped(false);
    if (last) onDone();
    else setI(i + 1);
  };
  useHotkey((e) => e.key === ' ', () => void say(spoken));
  useHotkey((e) => e.key === 'f' || e.key === 'F', () => setFlipped((f) => !f));
  useHotkey((e) => e.key === 'ArrowRight' || e.key === 'Enter', next);
  useHotkey((e) => e.key === 'ArrowLeft' && i > 0, () => {
    setFlipped(false);
    setI(i - 1);
  });

  return (
    <div className="mx-auto max-w-[640px]">
      <div className="mb-4 flex items-center justify-between">
        <p className="smallcaps">
          Neue Wörter · <span className="num">{i + 1}</span> / {words.length}
        </p>
        <div className="flex gap-1" aria-hidden>
          {words.map((x, k) => (
            <span key={x.id} className="h-1.5 w-6 rounded-full" style={{ background: k <= i ? 'var(--ink)' : 'var(--rule)' }} />
          ))}
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.article
          key={`${w.id}-${flipped}`}
          initial={{ opacity: 0, rotateY: flipped ? -12 : 12, y: 6 }}
          animate={{ opacity: 1, rotateY: 0, y: 0 }}
          exit={{ opacity: 0, rotateY: flipped ? 12 : -12 }}
          transition={{ duration: 0.22, ease: EASE }}
          className="card relative min-h-[380px] overflow-hidden p-7 sm:p-10"
          style={{ transformPerspective: 900 }}
          aria-live="polite"
        >
          <span
            aria-hidden
            className="absolute inset-x-0 top-0 h-1.5"
            style={{ background: w.article ? `var(--${w.article})` : 'var(--rule)' }}
          />
          <div className="flex items-center justify-between">
            <LevelBadge level={w.level} />
            <span className="text-[12px] font-bold text-ink-3-text">{posLabel(w.partOfSpeech)}</span>
          </div>
          {!flipped ? (
            <div className="mt-8">
              <h2 className="font-display text-[52px] font-semibold leading-[1.02] tracking-[-0.025em] text-ink sm:text-[68px]">
                <GermanWord word={w} />
              </h2>
              {w.plural && (
                <p lang="de" className="mt-2 text-[15px] text-ink-3-text">
                  Plural: {w.plural}
                </p>
              )}
              <p className="ipa mt-3 text-[19px]">{w.ipa}</p>
              <p className="mt-1 text-[14px] text-ink-3-text">{w.pronunciationHint}</p>
              <div className="mt-5">
                <PlayButtons text={spoken} label={w.lemma} />
              </div>
              <p lang="de" className="german-serif mt-7 border-t border-rule pt-5 text-[20px] leading-[1.5] text-ink">
                {w.exampleDe}
              </p>
            </div>
          ) : (
            <div className="mt-8">
              <p className="smallcaps">English</p>
              <h2 className="mt-2 font-display text-[44px] font-semibold leading-tight text-ink sm:text-[54px]">{w.translation}</h2>
              {w.altTranslations.length > 0 && <p className="mt-1 text-[15px] text-ink-3-text">also: {w.altTranslations.join(', ')}</p>}
              <p className="mt-7 border-t border-rule pt-5 text-[17px] text-ink-2">{w.exampleEn}</p>
              <p lang="de" className="german-serif mt-2 text-[17px] text-ink-3-text">
                {w.exampleDe}
              </p>
            </div>
          )}
        </motion.article>
      </AnimatePresence>
      <div className="mt-5 flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          icon={<ArrowLeft size={16} />}
          disabled={i === 0}
          onClick={() => {
            setFlipped(false);
            setI(i - 1);
          }}
        >
          Zurück
        </Button>
        <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={() => setFlipped((f) => !f)} aria-pressed={flipped}>
          {flipped ? 'Deutsch' : 'English'}
        </Button>
        <Button variant="ink" iconRight={<ArrowRight size={16} />} onClick={next} data-testid="card-next">
          {last ? 'Zum Quiz' : 'Weiter'}
        </Button>
      </div>
      <p className="mt-4 hidden justify-center gap-4 text-[12px] text-ink-3-text sm:flex">
        <span>
          <Kbd>Space</Kbd> hören
        </span>
        <span>
          <Kbd>F</Kbd> flip
        </span>
        <span>
          <Kbd>←</Kbd> <Kbd>→</Kbd> navigate
        </span>
      </p>
    </div>
  );
}

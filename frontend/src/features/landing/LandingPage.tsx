import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpenText, Ear, Repeat2, TrainTrack } from 'lucide-react';
import { Wordmark } from '@/components/Logo';
import { ButtonLink } from '@/components/ui/Button';
import { ArticleText } from '@/components/ui/German';
import { useAuth } from '@/store/auth';
import { EASE, drawVariants } from '@/lib/motion';
import { useMemo } from 'react';
import { useDocumentTitle, useIsDesktop, usePrefersReducedMotion } from '@/lib/hooks';

function geometry(W: number, H: number) {
  const wave = (t: number) => ({
    x: 30 + t * (W - 60),
    y: H / 2 + Math.sin(t * Math.PI * 2.5 - 0.6) * (H * 0.3) * (0.75 + 0.25 * Math.cos(t * Math.PI)),
  });
  const line = Array.from({ length: 401 }, (_, i) => wave(i / 400));
  const dots = Array.from({ length: 100 }, (_, i) => ({ ...wave(i / 99), day: i + 1 }));
  const pathFor = (from: number, to: number) =>
    line
      .filter((_, i) => i / 400 >= from - 1e-9 && i / 400 <= to + 1e-9)
      .map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
  return { dots, pathFor };
}
const MILESTONES = [1, 31, 61, 91, 100];
const SEGMENTS = [
  { from: 0, to: 0.3, color: 'var(--line-easy)' },
  { from: 0.3, to: 0.6, color: 'var(--line-medium)' },
  { from: 0.6, to: 0.9, color: 'var(--line-hard)' },
  { from: 0.9, to: 1, color: 'var(--ink-2)' },
];

function dotColor(day: number) {
  if (day <= 30) return 'var(--line-easy)';
  if (day <= 60) return 'var(--line-medium)';
  if (day <= 90) return 'var(--line-hard)';
  return 'var(--ink-2)';
}

export function HeroLine() {
  const reduced = usePrefersReducedMotion();
  const desktop = useIsDesktop();
  const W = desktop ? 1200 : 620;
  const H = desktop ? 240 : 260;
  const fs = desktop ? 15 : 22;
  const { dots: DOTS, pathFor } = useMemo(() => geometry(W, H), [W, H]);
  const total = 2.4;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label="A rail line with 100 stations, from A1 to B1">
      {SEGMENTS.map((s, i) => (
        <motion.path
          key={i}
          d={pathFor(s.from, s.to)}
          fill="none"
          stroke={s.color}
          strokeWidth={5}
          strokeLinecap="round"
          variants={drawVariants}
          initial={reduced ? false : 'hidden'}
          animate="shown"
          transition={{ duration: total * (s.to - s.from), delay: 0.3 + total * s.from, ease: 'linear' }}
        />
      ))}
      {DOTS.map((d) => {
        const milestone = MILESTONES.includes(d.day);
        return (
          <motion.circle
            key={d.day}
            cx={d.x}
            cy={d.y}
            r={milestone ? (desktop ? 7.5 : 10) : desktop ? 3.6 : 4.2}
            fill={milestone ? 'var(--card)' : dotColor(d.day)}
            stroke={milestone ? (d.day === 100 ? 'var(--signal)' : dotColor(d.day)) : 'var(--paper)'}
            strokeWidth={milestone ? 3.5 : 1.5}
            initial={reduced ? false : { opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2, delay: 0.3 + total * ((d.day - 1) / 99), ease: EASE }}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          />
        );
      })}
      {[
        { day: 1, label: 'Tag 1 · A1', dy: -22, anchor: 'start' as const, dx: -8 },
        { day: 31, label: 'A2', dy: 38, anchor: 'middle' as const, dx: 0 },
        { day: 61, label: 'B1', dy: -22, anchor: 'middle' as const, dx: 0 },
        { day: 100, label: 'Tag 100', dy: 40, anchor: 'end' as const, dx: 8 },
      ].map(({ day, label, dy, anchor, dx }) => {
        const d = DOTS[day - 1];
        return (
          <motion.text
            key={day}
            x={d.x + dx}
            y={d.y + dy * (desktop ? 1 : 1.3)}
            textAnchor={anchor}
            fontFamily="Manrope"
            fontWeight={700}
            fontSize={fs}
            letterSpacing="0.08em"
            fill="var(--ink-2)"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 + total * ((day - 1) / 99) }}
          >
            {label.toUpperCase()}
          </motion.text>
        );
      })}
    </svg>
  );
}

const FEATURES = [
  {
    icon: Repeat2,
    de: 'Wörter, die bleiben',
    en: 'Spaced repetition',
    body: '450 words with IPA and audio. The ones you miss come back, again and again, until they stick.',
  },
  {
    icon: Ear,
    de: 'Lesen · Hören · Schreiben',
    en: 'Graded practice',
    body: '180 exercises with real feedback: tap any word in a text, replay audio slowly, get your writing corrected.',
  },
  {
    icon: TrainTrack,
    de: 'Ein Fahrplan',
    en: 'One stop a day',
    body: 'A new lesson unlocks each day. 15–25 calm minutes, and in 100 days you arrive at a solid B1.',
  },
];

export function LandingPage() {
  useDocumentTitle('100 Tage. Ein Weg. Deutsch.');
  const token = useAuth((s) => s.token);
  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="mx-auto flex max-w-[1200px] items-center justify-between px-5 py-5 sm:px-8">
        <Wordmark />
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Account">
          {token ? (
            <ButtonLink to="/app" variant="ink" size="sm" iconRight={<ArrowRight size={15} />}>
              Zu Heute
            </ButtonLink>
          ) : (
            <>
              <Link to="/login" className="inline-flex min-h-[44px] items-center rounded-[12px] px-4 text-[14px] font-bold text-ink-2 hover:text-ink">
                Anmelden
              </Link>
              <ButtonLink to="/register" variant="ink" size="sm">
                Konto erstellen
              </ButtonLink>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-[1200px] px-5 pb-6 pt-10 sm:px-8 sm:pt-16 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end lg:gap-x-16">
          <motion.p
            className="smallcaps mb-5 lg:col-span-2"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
          >
            German from zero to B1 · 15 minutes a day
          </motion.p>
          <motion.h1
            lang="de"
            className="display text-[60px] text-ink sm:text-[104px] lg:text-[128px]"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE, delay: 0.05 }}
          >
            <span className="block">100 Tage.</span> <span className="block text-ink-2">Ein Weg.</span> <span className="block italic text-signal" style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}>Deutsch.</span>
          </motion.h1>
          <div className="mt-10 flex max-w-[620px] flex-col gap-7 lg:mt-0 lg:pb-3">
            <motion.p
              className="max-w-[46ch] text-[17px] leading-relaxed text-ink-2 sm:text-[19px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.3 }}
            >
              Wortweg is a calm daily habit. Open it, ride one station of the line: new words, a little grammar,
              reading, listening and writing. Words you keep getting wrong keep coming back until they stick.
            </motion.p>
            <motion.div
              className="flex flex-wrap items-center gap-3"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.25, ease: EASE }}
            >
              <ButtonLink to={token ? '/app' : '/register'} size="lg" iconRight={<ArrowRight size={18} />}>
                {token ? 'Weiterfahren' : 'Jetzt einsteigen'}
              </ButtonLink>
              {!token && (
                <ButtonLink to="/login" variant="secondary" size="lg">
                  I have an account
                </ButtonLink>
              )}
            </motion.div>
          </div>
        </section>

        <section className="mx-auto max-w-[1200px] px-3 py-10 sm:px-6" aria-label="The 100-day track">
          <HeroLine />
        </section>

        <section className="mx-auto grid max-w-[1200px] gap-4 px-5 pb-10 sm:px-8 md:grid-cols-3" aria-label="Features">
          {FEATURES.map(({ icon: Icon, de, en, body }, i) => (
            <motion.article
              key={de}
              className="card p-7"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.5 + i * 0.08, ease: EASE }}
            >
              <span className="mb-6 grid h-11 w-11 place-items-center rounded-full bg-paper-2 text-signal" aria-hidden>
                <Icon size={20} />
              </span>
              <p className="smallcaps">{en}</p>
              <h2 lang="de" className="mt-1.5 text-[25px] text-ink">
                {de}
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{body}</p>
            </motion.article>
          ))}
        </section>

        <section className="mx-auto max-w-[1200px] px-5 pb-20 sm:px-8" aria-label="A word card">
          <div className="card grid items-center gap-8 overflow-hidden p-7 sm:p-10 md:grid-cols-[1.1fr_1fr]">
            <div>
              <p className="smallcaps">Every noun, colour-coded</p>
              <h2 className="mt-2 text-[30px] text-ink sm:text-[38px]">
                See the article. <span className="text-ink-3-text">Hear the word.</span>
              </h2>
              <p className="mt-4 max-w-[44ch] text-[15.5px] leading-relaxed text-ink-2">
                <ArticleText article="der" /> is blue, <ArticleText article="die" /> is red, <ArticleText article="das" /> is green: everywhere a
                noun appears. Each word has IPA, a plain-English pronunciation hint and audio at normal or slow speed.
              </p>
            </div>
            <div className="rounded-[18px] border border-rule bg-paper p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <span className="smallcaps">A1 · travel</span>
                <BookOpenText size={16} className="text-ink-3" aria-hidden />
              </div>
              <p lang="de" className="mt-5 font-display text-[46px] font-semibold leading-none tracking-[-0.02em] text-ink sm:text-[56px]">
                <ArticleText article="der" className="font-semibold" /> Bahnhof
              </p>
              <p className="ipa mt-3 text-[15px]">/ˈbaːnˌhoːf/</p>
              <p className="mt-1 text-[14px] text-ink-3-text">BAHN-hohf · the train station</p>
              <p lang="de" className="german-serif mt-5 border-t border-rule pt-4 text-[18px] text-ink">
                Der Zug fährt um acht Uhr vom Bahnhof ab.
              </p>
              <p className="mt-1 text-[14px] text-ink-3-text">The train leaves the station at eight.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-2 px-5 py-8 text-[13px] text-ink-3-text sm:flex-row sm:px-8">
          <span>Wortweg · learn German on a 100-day track</span>
          <span lang="de">Gute Reise.</span>
        </div>
      </footer>
    </div>
  );
}

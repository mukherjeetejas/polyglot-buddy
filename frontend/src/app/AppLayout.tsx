import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { BarChart3, BookOpenText, CircleHelp, Flame, LogOut, PenLine, Settings, Sun, TrainTrack, VolumeX, X } from 'lucide-react';
import { Wordmark } from '@/components/Logo';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useLogout, useMe } from '@/api/auth';
import { useStatsOverview } from '@/api/stats';
import { useVoices } from '@/lib/hooks';
import { pageVariants } from '@/lib/motion';

const NAV = [
  { to: '/app', end: true, de: 'Heute', en: 'Today', icon: Sun },
  { to: '/app/track', de: 'Fahrplan', en: 'Track', icon: TrainTrack },
  { to: '/app/words', de: 'Wörter', en: 'Words', icon: BookOpenText },
  { to: '/app/exercises', de: 'Übungen', en: 'Exercises', icon: PenLine },
  { to: '/app/progress', de: 'Fortschritt', en: 'Progress', icon: BarChart3 },
  { to: '/app/settings', de: 'Einstellungen', en: 'Settings', icon: Settings },
] as const;

export function AppLayout() {
  const location = useLocation();
  useMe();
  return (
    <div className="min-h-dvh md:pl-[240px]">
      <SideRail />
      <MobileTopBar />
      <main id="main" className="mx-auto w-full max-w-content px-4 pb-28 pt-5 sm:px-8 md:pb-16 md:pt-10">
        <VoiceNotice />
        <Suspense fallback={<PageSkeleton />}>
          <motion.div key={location.pathname} variants={pageVariants} initial="initial" animate="animate">
            <Outlet />
          </motion.div>
        </Suspense>
      </main>
      <BottomTabs />
    </div>
  );
}

function SideRail() {
  const logout = useLogout();
  const me = useMe();
  const stats = useStatsOverview();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col border-r border-rule bg-paper md:flex" aria-label="Main">
      <Link to="/app" className="mx-6 mb-8 mt-8 inline-flex rounded-md" aria-label="Wortweg, go to Heute">
        <Wordmark />
      </Link>
      <nav className="flex-1 px-3">
        <ul className="space-y-0.5">
          {NAV.map(({ to, de, en, icon: Icon, ...rest }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={'end' in rest}
                className={({ isActive }) =>
                  clsx(
                    'group relative flex min-h-[52px] items-center gap-3 rounded-[12px] px-3 py-2 transition-colors duration-200',
                    isActive ? 'bg-card text-ink shadow-card' : 'text-ink-2 hover:bg-paper-2 hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span aria-hidden className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full bg-signal" />}
                    <Icon size={19} strokeWidth={isActive ? 2.2 : 1.8} className={isActive ? 'text-signal' : 'text-ink-3 group-hover:text-ink-2'} aria-hidden />
                    <span className="flex flex-col leading-tight">
                      <span lang="de" className="text-[15px] font-bold">
                        {de}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-3-text">{en}</span>
                    </span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
        <NavLink
          to="/app/start"
          className={({ isActive }) =>
            clsx(
              'mt-4 flex min-h-[44px] items-center gap-3 rounded-[12px] border border-dashed px-3 text-[13px] font-bold transition-colors',
              isActive ? 'border-signal text-ink' : 'border-rule text-ink-2 hover:border-ink-3 hover:text-ink',
            )
          }
        >
          <CircleHelp size={17} className="text-signal" aria-hidden />
          Complete beginner?
        </NavLink>
      </nav>
      <div className="m-3 rounded-[16px] border border-rule bg-card p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-display text-[15px] font-semibold text-paper" aria-hidden>
            {(me.data?.displayName ?? '?').slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold text-ink">{me.data?.displayName ?? '…'}</p>
            <p className="num flex items-center gap-1 truncate whitespace-nowrap text-[12px] text-ink-3-text">
              <Flame size={12} className="text-senf" aria-hidden />
              {stats.data ? `${stats.data.currentStreak} Tage · ${stats.data.xp.toLocaleString('en')} XP` : ' '}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            window.location.assign('/');
          }}
          className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[10px] text-[13px] font-bold text-ink-3-text transition-colors hover:bg-paper-2 hover:text-ink"
        >
          <LogOut size={15} aria-hidden /> Log out
        </button>
      </div>
    </aside>
  );
}

function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-rule bg-[color-mix(in_srgb,var(--paper)_88%,transparent)] px-4 backdrop-blur-md md:hidden">
      <Link to="/app" aria-label="Wortweg, go to Heute">
        <Wordmark />
      </Link>
      <div className="flex items-center">
      <NavLink
        to="/app/start"
        aria-label="Erste Schritte (complete beginner? start here)"
        className={({ isActive }) =>
          clsx('inline-flex h-11 w-11 items-center justify-center rounded-full', isActive ? 'text-signal' : 'text-ink-2')
        }
      >
        <CircleHelp size={20} aria-hidden />
      </NavLink>
      <NavLink
        to="/app/settings"
        aria-label="Einstellungen (settings)"
        className={({ isActive }) =>
          clsx('inline-flex h-11 w-11 items-center justify-center rounded-full', isActive ? 'text-signal' : 'text-ink-2')
        }
      >
        <Settings size={20} aria-hidden />
      </NavLink>
      </div>
    </header>
  );
}

function BottomTabs() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-[color-mix(in_srgb,var(--card)_92%,transparent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {NAV.slice(0, 5).map(({ to, de, en, icon: Icon, ...rest }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={'end' in rest}
              aria-label={`${de} (${en})`}
              className={({ isActive }) =>
                clsx(
                  'relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-[10.5px] font-bold transition-colors',
                  isActive ? 'text-signal-ink' : 'text-ink-3-text',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span aria-hidden className="absolute top-0 h-[3px] w-8 rounded-b-full bg-signal" />}
                  <Icon size={21} strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                  <span lang="de">{de}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Visible notice when the browser has no German voice installed. */
function VoiceNotice() {
  const { status } = useVoices();
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem('wortweg.voiceNotice') === '1');
  if (dismissed || (status !== 'missing' && status !== 'unsupported')) return null;
  return (
    <div role="status" className="tint-senf mb-6 flex items-start gap-3 rounded-[14px] border border-rule px-4 py-2.5">
      <VolumeX size={16} className="mt-[3px] shrink-0 text-ink-2" aria-hidden />
      <div className="flex-1 text-[13px] leading-snug text-ink-2">
        <p className="inline font-bold text-ink">
          {status === 'unsupported' ? 'Audio is not available in this browser.' : 'No German voice found on this device.'}
        </p>
        <p className="inline">
          {" "}
          {status === 'unsupported'
            ? 'Pronunciation and listening exercises need speech synthesis. Try a recent Chrome, Edge or Safari.'
            : 'Install a German (Deutsch) voice in your system speech settings for clear pronunciation.'}
        </p>
      </div>
      <button
        type="button"
        aria-label="Dismiss notice"
        className="-my-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-3 hover:text-ink"
        onClick={() => {
          sessionStorage.setItem('wortweg.voiceNotice', '1');
          setDismissed(true);
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
}

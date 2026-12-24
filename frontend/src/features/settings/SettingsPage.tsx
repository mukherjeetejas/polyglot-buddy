import { useMemo, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { LogOut, Monitor, Moon, Play, Sun } from 'lucide-react';
import { useLogout, useMe, useUpdateSettings } from '@/api/auth';
import { Button } from '@/components/ui/Button';
import { Card, PageHeader } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { germanVoices, pickVoice, speak } from '@/lib/speech';
import { useDocumentTitle, useVoices } from '@/lib/hooks';
import type { Settings } from '@/types/api';

function Row({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-3 border-b border-rule py-5 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="sm:max-w-[46%]">
        <label htmlFor={htmlFor} className="text-[15px] font-bold text-ink">
          {label}
        </label>
        {hint && <p className="mt-0.5 text-[13px] text-ink-3-text">{hint}</p>}
      </div>
      <div className="sm:flex sm:justify-end">{children}</div>
    </div>
  );
}

const inputCls =
  'h-11 w-full rounded-[12px] border border-rule bg-card px-3.5 text-[14px] font-bold text-ink-2 focus:border-ink-3 focus:outline-none sm:w-[300px]';

export function SettingsPage() {
  useDocumentTitle('Einstellungen');
  const me = useMe();
  const update = useUpdateSettings();
  const toast = useToast();
  const logout = useLogout();
  const { voices, status } = useVoices();
  const s = me.data?.settings;
  const [rate, setRate] = useState<number | null>(null);
  const zones = useMemo(() => {
    try {
      return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
    } catch {
      return [];
    }
  }, []);

  const save = (patch: Partial<Settings>, msg = 'Gespeichert') =>
    update.mutate(patch, {
      onSuccess: () => toast({ title: msg, tone: 'success' }),
      onError: (e) => toast({ title: 'Could not save', description: (e as Error).message, tone: 'error' }),
    });

  if (!s) return <Skeleton rounded="lg" className="h-[520px]" />;
  const german = germanVoices(voices);
  const effective = pickVoice(voices, s.voiceName);
  const shownRate = rate ?? s.speechRate;

  return (
    <div className="mx-auto max-w-[820px]">
      <PageHeader de="Einstellungen" en="Settings" />

      <Card className="px-6 py-1 sm:px-8">
        <h2 className="smallcaps pt-5">Aussprache · audio</h2>
        <Row label="Speech rate" hint="How fast German is read aloud (0.6–1.2). Slow mode plays at 0.75× of this." htmlFor="rate">
          <div className="flex items-center gap-3 sm:w-[300px]">
            <input
              id="rate"
              type="range"
              min={0.6}
              max={1.2}
              step={0.05}
              value={shownRate}
              onChange={(e) => setRate(Number(e.target.value))}
              onPointerUp={() => rate !== null && save({ speechRate: rate })}
              onKeyUp={() => rate !== null && save({ speechRate: rate })}
              className="h-11 flex-1 accent-[var(--signal)]"
              aria-valuetext={`${shownRate.toFixed(2)} times`}
            />
            <span className="num w-12 text-right text-[15px] font-bold text-ink">{shownRate.toFixed(2)}×</span>
            <button
              type="button"
              aria-label="Test speech rate"
              onClick={() => void speak('Guten Tag! Wie geht es Ihnen heute?', { rate: shownRate, voiceName: s.voiceName })}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-rule bg-card text-ink-2 hover:text-ink"
            >
              <Play size={15} fill="currentColor" />
            </button>
          </div>
        </Row>
        <Row
          label="German voice"
          hint={
            status === 'missing'
              ? 'No German voice is installed. Add one in your system speech settings.'
              : status === 'unsupported'
                ? 'This browser has no speech synthesis.'
                : `Automatic picks the best one available${effective ? ` (now: ${effective.name})` : ''}.`
          }
          htmlFor="voice"
        >
          <select id="voice" className={inputCls} value={s.voiceName ?? ''} onChange={(e) => save({ voiceName: e.target.value || null })} disabled={!german.length}>
            <option value="">Automatic</option>
            {german.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </Row>
      </Card>

      <Card className="mt-6 px-6 py-1 sm:px-8">
        <h2 className="smallcaps pt-5">Darstellung · appearance</h2>
        <Row label="Theme">
          <div className="flex rounded-[14px] border border-rule bg-paper p-1" role="radiogroup" aria-label="Theme">
            {(
              [
                ['system', 'System', Monitor],
                ['light', 'Hell', Sun],
                ['dark', 'Dunkel', Moon],
              ] as const
            ).map(([k, l, Icon]) => (
              <button
                key={k}
                role="radio"
                aria-checked={s.theme === k}
                onClick={() => save({ theme: k })}
                className={clsx(
                  'inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-bold transition-colors',
                  s.theme === k ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink',
                )}
              >
                <Icon size={15} aria-hidden /> <span lang="de">{l}</span>
              </button>
            ))}
          </div>
        </Row>
      </Card>

      <Card className="mt-6 px-6 py-1 sm:px-8">
        <h2 className="smallcaps pt-5">Tagesplan · schedule</h2>
        <Row label="Timezone" hint="Decides when “tomorrow” starts, so the next lesson unlocks at your midnight." htmlFor="tz">
          {zones.length ? (
            <select id="tz" className={inputCls} value={s.timezone} onChange={(e) => save({ timezone: e.target.value })}>
              {!zones.includes(s.timezone) && <option value={s.timezone}>{s.timezone}</option>}
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          ) : (
            <input id="tz" className={inputCls} defaultValue={s.timezone} onBlur={(e) => e.target.value !== s.timezone && save({ timezone: e.target.value })} />
          )}
        </Row>
        <Row label="Daily reminder" hint="Stored for later; Wortweg doesn’t send notifications yet." htmlFor="reminder">
          <div className="flex items-center gap-2">
            <input
              id="reminder"
              type="time"
              className={clsx(inputCls, 'sm:w-[160px]')}
              defaultValue={s.reminderTime ?? ''}
              onBlur={(e) => (e.target.value || null) !== s.reminderTime && save({ reminderTime: e.target.value || null })}
            />
            {s.reminderTime && (
              <Button variant="ghost" size="sm" onClick={() => save({ reminderTime: null }, 'Reminder cleared')}>
                Clear
              </Button>
            )}
          </div>
        </Row>
      </Card>

      <Card className="mt-6 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="text-[15px] font-bold text-ink">{me.data?.displayName}</p>
          <p className="text-[13px] text-ink-3-text">{me.data?.email}</p>
        </div>
        <Button
          variant="danger"
          icon={<LogOut size={16} />}
          onClick={() => {
            logout();
            window.location.assign('/');
          }}
        >
          Log out
        </Button>
      </Card>
    </div>
  );
}

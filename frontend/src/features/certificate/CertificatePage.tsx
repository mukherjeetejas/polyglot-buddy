import { ArrowLeft, Lock, Printer } from 'lucide-react';
import { useMe } from '@/api/auth';
import { useTrack } from '@/api/lessons';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Wordmark } from '@/components/Logo';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';

/** Printable certificate: Fraunces, the user's name, a rail line ending in a "B1" station. */
export function CertificatePage() {
  useDocumentTitle('Zertifikat');
  const me = useMe();
  const track = useTrack();
  const final = track.data?.find((s) => s.day === 100);
  const earned = final?.status === 'COMPLETED';
  const done = track.data?.filter((s) => s.status === 'COMPLETED').length ?? 0;

  return (
    <div className="min-h-dvh px-4 py-6 sm:px-8 print:p-0">
      <div className="no-print mx-auto mb-6 flex max-w-[1000px] items-center justify-between">
        <ButtonLink to="/app" variant="ghost" icon={<ArrowLeft size={16} />}>
          Zu Heute
        </ButtonLink>
        {earned && (
          <Button variant="secondary" icon={<Printer size={16} />} onClick={() => window.print()}>
            Print
          </Button>
        )}
      </div>

      {track.isLoading ? (
        <Skeleton rounded="lg" className="mx-auto h-[600px] max-w-[1000px]" />
      ) : !earned ? (
        <div className="card mx-auto flex max-w-[560px] flex-col items-center px-6 py-14 text-center">
          <Lock size={22} className="text-ink-3" aria-hidden />
          <h1 lang="de" className="display mt-4 text-[40px] text-ink">
            Das Zertifikat wartet.
          </h1>
          <p className="mt-3 text-[15px] text-ink-2">
            Pass the final assessment on Tag 100 to earn it. You’ve completed <span className="num font-bold text-ink">{done}</span> of 100 stations.
          </p>
          <ButtonLink to="/app/track" className="mt-7">
            Fahrplan
          </ButtonLink>
        </div>
      ) : (
        <article
          className="relative mx-auto aspect-[1.414/1] w-full max-w-[1000px] overflow-hidden rounded-[6px] border border-rule bg-card p-[5%] shadow-lift print:shadow-none"
          aria-label="Certificate of completion"
        >
          <div className="absolute inset-[2.2%] rounded-[4px] border-2 border-ink" aria-hidden />
          <div className="absolute inset-[3%] rounded-[2px] border border-rule" aria-hidden />
          <div className="relative flex h-full flex-col items-center justify-between text-center">
            <div className="flex flex-col items-center">
              <Wordmark />
              <p className="smallcaps mt-[3%] !text-[clamp(9px,1.3vw,13px)]">Zertifikat · Certificate of completion</p>
            </div>
            <div>
              <p lang="de" className="text-[clamp(12px,1.8vw,18px)] text-ink-2">
                Hiermit wird bestätigt, dass
              </p>
              <h1 className="display mt-[2%] text-[clamp(30px,6.5vw,72px)] text-ink">{me.data?.displayName}</h1>
              <p lang="de" className="mx-auto mt-[2%] max-w-[46ch] text-[clamp(12px,1.8vw,18px)] text-ink-2">
                den Wortweg vollständig gefahren ist: 100 Tage, 450 Wörter, von A1 bis <span className="font-bold text-ink">B1</span>.
              </p>
            </div>
            <CertLine />
            <div className="flex w-full items-end justify-between text-left text-[clamp(10px,1.3vw,13px)] text-ink-2">
              <div>
                <p className="smallcaps">Datum</p>
                <p className="num font-bold text-ink">{final?.completedAt ? formatDate(final.completedAt, { day: 'numeric', month: 'long', year: 'numeric' }) : ''}</p>
              </div>
              <div className="text-right">
                <p className="smallcaps">Abschlusstest</p>
                <p className="num font-bold text-ink">{final?.score ?? '–'} / 100</p>
              </div>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}

function CertLine() {
  const stops = [0, 0.3, 0.6, 1];
  return (
    <svg viewBox="0 0 800 80" className="w-[86%]" aria-hidden>
      <path d="M 20 50 H 240" stroke="var(--line-easy)" strokeWidth="6" strokeLinecap="round" />
      <path d="M 240 50 H 480" stroke="var(--line-medium)" strokeWidth="6" strokeLinecap="round" />
      <path d="M 480 50 H 760" stroke="var(--line-hard)" strokeWidth="6" strokeLinecap="round" />
      {stops.slice(0, 3).map((t, i) => (
        <g key={i}>
          <circle cx={20 + t * 740} cy={50} r={9} fill="var(--card)" stroke="var(--ink)" strokeWidth={3} />
          <text x={20 + t * 740} y={26} textAnchor="middle" fontFamily="Manrope" fontWeight={700} fontSize={14} fill="var(--ink-2)">
            {['Tag 1 · A1', 'Tag 31 · A2', 'Tag 61 · B1'][i]}
          </text>
        </g>
      ))}
      <circle cx={760} cy={50} r={20} fill="var(--signal)" />
      <text x={760} y={56} textAnchor="middle" fontFamily="Manrope" fontWeight={800} fontSize={16} fill="var(--on-signal)">
        B1
      </text>
    </svg>
  );
}

import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import { StationArt } from '@/components/ui/States';
import { isApiError } from '@/api/client';

/** Per-route error boundary. */
export function RouteError() {
  const error = useRouteError();
  const notFound = (isRouteErrorResponse(error) && error.status === 404) || (isApiError(error) && error.status === 404);
  const chunkFailed = error instanceof Error && /dynamically imported module|Loading chunk/i.test(error.message);
  if (import.meta.env.DEV) console.error(error);
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-6 text-center">
      <StationArt />
      <p className="smallcaps mt-6">{notFound ? 'Not found' : 'Unexpected stop'}</p>
      <h1 lang="de" className="display mt-2 text-[40px] text-ink">
        {notFound ? 'Hier hält kein Zug.' : 'Kurzer Halt.'}
      </h1>
      <p className="mt-3 text-[15px] text-ink-2">
        {notFound
          ? 'This page doesn’t exist. Let’s get you back on the line.'
          : chunkFailed
            ? 'A new version of Wortweg is available. Reload to continue.'
            : 'Something went wrong on this page. Your progress is safe.'}
      </p>
      <div className="mt-7 flex gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[44px] rounded-[12px] border border-rule bg-card px-5 text-[14px] font-bold text-ink"
        >
          Reload
        </button>
        <Link to="/app" className="inline-flex min-h-[44px] items-center rounded-[12px] bg-signal-ink px-5 text-[14px] font-bold text-on-signal">
          Zu Heute
        </Link>
      </div>
    </div>
  );
}

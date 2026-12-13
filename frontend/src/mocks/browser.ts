import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { resetDb } from './db';

export const worker = setupWorker(...handlers);

export async function startMocks() {
  await worker.start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: '/mockServiceWorker.js' },
  });
  // Handy in dev tools: wortwegMock.reset()
  (window as unknown as { wortwegMock: unknown }).wortwegMock = { reset: resetDb };
  console.info('%cWortweg%c mock API active (MSW). Demo login: demo@wortweg.app / wortweg123', 'font-weight:bold;color:#E2462C', '');
}

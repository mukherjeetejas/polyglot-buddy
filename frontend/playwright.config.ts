import { defineConfig, devices } from '@playwright/test';

/**
 * E2E_REAL=1 → run against the real backend (VITE_API_BASE_URL, default http://localhost:8080/api/v1)
 *              using the normal dev server on :5173 (the backend's CORS allows that origin).
 * otherwise  → run against the in-browser MSW mocks on :5180.
 */
const real = !!process.env.E2E_REAL;
const port = real ? 5173 : 5180;

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: {
    command: real ? `npx vite --port ${port} --strictPort` : `npx vite --mode mock --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});

import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StartPage } from './StartPage';
import { STARTER_WORDS } from './starterWords';

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <StartPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('starter words (F7)', () => {
  it('has exactly 25 unique words, each with an example', () => {
    expect(STARTER_WORDS).toHaveLength(25);
    expect(new Set(STARTER_WORDS.map((w) => w.de)).size).toBe(25);
    expect(new Set(STARTER_WORDS.map((w) => w.en)).size).toBe(25);
    for (const w of STARTER_WORDS) expect(w.exampleDe.length).toBeGreaterThan(0);
  });
});

describe('StartPage', () => {
  it('shows the TL;DR and runs a 10-question quick check without calling the server', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }));
    renderPage();
    expect(screen.getByText('One stop a day.')).toBeInTheDocument();
    expect(screen.getByText('1 / 10')).toBeInTheDocument();

    const quiz = screen.getByText('Kurzer Test').closest('.card') as HTMLElement;
    for (let n = 0; n < 10; n++) {
      const options = within(quiz)
        .getAllByRole('button')
        .filter((b) => !b.getAttribute('aria-label') && b.textContent !== 'Weiter');
      await userEvent.click(options[0]);
      await userEvent.click(within(quiz).getByRole('button', { name: /Weiter/ }));
    }
    expect(within(quiz).getByText(/\/ 10/)).toBeInTheDocument();
    expect(within(quiz).getByRole('button', { name: /Try again/ })).toBeInTheDocument();

    // Only the "today" lookup for the lesson link may hit the API; the quiz never does.
    for (const [url] of fetchMock.mock.calls) expect(String(url)).not.toMatch(/vocab|attempt|answer/);
    fetchMock.mockRestore();
  });
});

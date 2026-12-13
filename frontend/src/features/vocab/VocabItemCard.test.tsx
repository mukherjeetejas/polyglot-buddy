import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { VocabItemCard } from './VocabItemCard';
import { buildNewWordQuiz } from './session';
import type { VocabAnswerResult, Word } from '@/types/api';

const word = (id: string, lemma: string, translation: string, article: Word['article'] = null): Word => ({
  id, level: 'EASY', theme: 't', lemma, article, partOfSpeech: article ? 'NOUN' : 'VERB', plural: null, translation,
  altTranslations: [], ipa: '/x/', pronunciationHint: '', exampleDe: '', exampleEn: '', introducedOnDay: 1,
});

const result: VocabAnswerResult = {
  correct: false, almost: false, expected: 'die Mutter', note: 'Article: die',
  progress: { wordId: 'm', status: 'LEARNING', box: 1, dueAt: null, recentAccuracy: 0, last5: [false], timesSeen: 1, timesCorrect: 0 },
  promoted: false, becameWeak: true, xpEarned: 0,
};

function wrap(ui: React.ReactNode) {
  return <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;
}

describe('VocabItemCard', () => {
  it('picks options with number keys, sends the answer to the server and shows its verdict', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(result), { status: 200 }));
    const onNext = vi.fn();
    render(
      wrap(
        <VocabItemCard
          item={{ itemId: 'i1', wordId: 'm', mode: 'ARTICLE', prompt: 'Mutter', options: ['der', 'die', 'das'] }}
          word={word('m', 'Mutter', 'mother', 'die')}
          onNext={onNext}
        />,
      ),
    );
    await userEvent.keyboard('1');
    expect(await screen.findByText('Nicht ganz.')).toBeInTheDocument();
    expect(screen.getByText('Article: die')).toBeInTheDocument();
    expect(screen.getByText(/Added to words to revisit/)).toBeInTheDocument();
    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body).toMatchObject({ wordId: 'm', mode: 'ARTICLE', answer: 'der' });
    await userEvent.keyboard('{Enter}');
    expect(onNext).toHaveBeenCalledWith(result);
    fetchMock.mockRestore();
  });

  it('typing items use a German input without spellcheck', () => {
    render(wrap(<VocabItemCard item={{ itemId: 'i2', wordId: 'm', mode: 'EN_TO_DE_TYPE', prompt: 'mother' }} onNext={() => {}} />));
    const input = screen.getByLabelText('Your answer in German');
    expect(input).toHaveAttribute('lang', 'de');
    expect(input).toHaveAttribute('spellcheck', 'false');
    expect(input).toHaveAttribute('autocapitalize', 'off');
    expect(screen.getByRole('button', { name: 'Insert ä' })).toBeInTheDocument();
  });
});

describe('buildNewWordQuiz', () => {
  it('makes a 4-option meaning item per word plus article items for nouns', () => {
    const all = [word('a', 'Hallo', 'hello'), word('b', 'Mutter', 'mother', 'die'), word('c', 'gehen', 'to go'), word('d', 'Land', 'country', 'das'), word('e', 'ich', 'I')];
    const items = buildNewWordQuiz(all.slice(0, 2), all);
    expect(items.filter((i) => i.mode === 'DE_TO_EN_CHOICE')).toHaveLength(2);
    expect(items.filter((i) => i.mode === 'ARTICLE').map((i) => i.wordId)).toEqual(['b']);
    for (const i of items.filter((x) => x.mode === 'DE_TO_EN_CHOICE')) {
      expect(i.options).toHaveLength(4);
      expect(new Set(i.options).size).toBe(4);
    }
  });
});

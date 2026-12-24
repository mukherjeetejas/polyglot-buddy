import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Last5Dots, GermanWord, ArticleChip } from './ui/German';
import { RailTrack } from './track/RailTrack';
import { currentStationDay, serpentinePoint, serpentineSegment, stationLabel } from './track/geometry';
import type { TrackStation } from '@/types/api';

describe('Last5Dots', () => {
  it('describes answers newest first and pads to five slots', () => {
    const { container } = render(<Last5Dots last5={[true, false, true]} />);
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Last 3 answers, newest first: right, wrong, right');
    const dots = container.querySelectorAll('span > span');
    expect(dots).toHaveLength(5);
    // newest on the left: first dot is "right" (tanne)
    expect((dots[0] as HTMLElement).style.background).toContain('--tanne');
    expect((dots[1] as HTMLElement).style.background).toContain('--die');
  });
  it('handles no answers', () => {
    render(<Last5Dots last5={[]} />);
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'No answers yet');
  });
});

describe('article colors', () => {
  it('always shows the article text with its color', () => {
    render(<GermanWord word={{ article: 'die', lemma: 'Mutter' }} />);
    const art = screen.getByText('die');
    expect(art).toHaveStyle({ color: 'var(--die-ink)' });
    expect(art.closest('[lang="de"]')).not.toBeNull();
  });
  it('renders a dash chip for non-nouns', () => {
    render(<ArticleChip article={null} />);
    expect(screen.getByText('–')).toBeInTheDocument();
  });
});

const stations: TrackStation[] = Array.from({ length: 100 }, (_, i) => ({
  day: i + 1,
  level: i < 30 ? 'EASY' : i < 60 ? 'MEDIUM' : 'HARD',
  kind: i === 99 ? 'FINAL' : i >= 90 ? 'REVIEW' : 'LEARN',
  title: i === 11 ? 'Im Restaurant' : `Lektion ${i + 1}`,
  status: i < 12 ? 'COMPLETED' : i === 12 ? 'UNLOCKS_TOMORROW' : 'LOCKED',
  score: i < 12 ? 84 : null,
  completedAt: i < 12 ? '2026-12-01T10:00:00Z' : null,
  unlocksOn: i === 12 ? '2026-12-15' : null,
}));

describe('track geometry', () => {
  it('builds a serpentine: rows of 10, alternating direction', () => {
    expect(serpentinePoint(0).y).toBe(serpentinePoint(9).y);
    expect(serpentinePoint(9).x).toBe(serpentinePoint(10).x); // U-turn keeps x
    expect(serpentinePoint(10).y).toBeGreaterThan(serpentinePoint(9).y);
    expect(serpentineSegment(9)).toContain(' A '); // arc at row end
    expect(serpentineSegment(3)).toContain(' L ');
  });
  it('labels stations for screen readers', () => {
    expect(stationLabel(stations[11])).toBe('Day 12, Im Restaurant, completed, score 84');
    expect(stationLabel(stations[12])).toBe('Day 13, Lektion 13, unlocks tomorrow');
  });
  it('finds the current station', () => {
    expect(currentStationDay(stations)).toBe(13);
  });
});

describe('RailTrack', () => {
  it('renders every station as a labelled button (both layouts)', async () => {
    const onSelect = vi.fn();
    for (const layout of ['serpentine', 'vertical'] as const) {
      const { unmount } = render(
        <Tooltip.Provider>
          <RailTrack stations={stations} onSelect={onSelect} layout={layout} />
        </Tooltip.Provider>,
      );
      expect(screen.getAllByRole('button')).toHaveLength(100);
      await userEvent.click(screen.getByRole('button', { name: 'Day 12, Im Restaurant, completed, score 84' }));
      unmount();
    }
    expect(onSelect).toHaveBeenCalledWith(12);
  });
});

import { expect, test, type Page } from '@playwright/test';
import { finishExercise, finishNewWords, login, register } from './helpers';

/**
 * Design review screenshots (mock mode): landing, dashboard, track, a practice item,
 * a reading exercise and a lesson summary, at 1440px and 390px, light and dark.
 * Output: frontend/screenshots/<name>-<width>-<scheme>.png
 */
const WIDTHS = [
  { w: 1440, h: 900 },
  { w: 390, h: 844 },
];

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
}

async function shoot(page: Page, name: string, width: number) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `screenshots/${name}-${width}-${scheme}.png`, fullPage: true });
  }
  await page.emulateMedia({ colorScheme: 'light' });
}

for (const { w, h } of WIDTHS) {
  test.describe(`screens @${w}`, () => {
    test.use({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });

    test(`landing, dashboard, track, practice, reading @${w}`, async ({ page }) => {
      await page.goto('/');
      await settle(page);
      await shoot(page, 'landing', w);

      await login(page, 'demo@wortweg.app', 'wortweg123');
      await expect(page.getByTestId('start-lesson')).toBeVisible();
      await settle(page);
      await shoot(page, 'dashboard', w);

      await page.goto('/app/track');
      await expect(page.locator('[data-day="100"]')).toBeVisible();
      await settle(page);
      await shoot(page, 'track', w);

      await page.goto('/app/practice');
      await expect(page.getByText(/^\d+ \/ \d+$/).first()).toBeVisible();
      await settle(page);
      await shoot(page, 'practice', w);

      await page.goto('/app/exercises/rd-easy-01');
      await expect(page.getByTestId('exercise-submit')).toBeVisible();
      await settle(page);
      // open one word popover so the tappable-word feature is visible
      await page.getByRole('button', { name: /show meaning of/ }).first().click();
      await page.waitForTimeout(200);
      await shoot(page, 'reading', w);
    });

    test(`lesson summary @${w}`, async ({ page }) => {
      await register(page, 'Mara Lindqvist');
      await page.getByTestId('start-lesson').click();
      await finishNewWords(page);
      await page.getByTestId('quiz-done').click();
      await page.getByTestId('grammar-done').click();
      await finishExercise(page);
      await finishExercise(page);
      await page.getByRole('button', { name: 'Lektion abschließen' }).click();
      await expect(page.getByTestId('lesson-summary')).toBeVisible();
      await settle(page);
      await shoot(page, 'lesson-summary', w);
    });
  });
}

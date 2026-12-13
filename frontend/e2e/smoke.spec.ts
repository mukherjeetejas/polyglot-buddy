import { expect, test } from '@playwright/test';
import { finishNewWords, register } from './helpers';

/** register → dashboard → start day 1 → finish the new-word quiz */
test('smoke: register, start day 1 and finish the new-word quiz', async ({ page }) => {
  await register(page);

  // Dashboard
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Guten (Morgen|Tag|Abend), Smoke/);
  const start = page.getByTestId('start-lesson');
  await expect(start).toBeVisible();
  await expect(page.getByRole('heading', { name: /Tag 1/ })).toBeVisible();
  await start.click();

  // Lesson player (day 1 has no warm-up words, so it starts at the new words)
  await expect(page).toHaveURL(/\/app\/lesson\/1$/);
  await finishNewWords(page);
  await page.getByTestId('quiz-done').click();
  await expect(page.getByTestId('grammar-step')).toBeVisible();
});

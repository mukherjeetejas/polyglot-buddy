import { expect, type Page } from '@playwright/test';

export async function register(page: Page, name = 'Smoke Tester') {
  const email = `smoke-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse-42');
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).toHaveURL(/\/app$/);
  return email;
}

export async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

/** Answers the current vocab item (first option, or a typed guess) and continues. */
export async function answerVocabItem(page: Page) {
  const options = page.getByRole('group', { name: /^(Options|Articles)$/ }).getByRole('button');
  const input = page.getByLabel('Your answer in German');
  await expect(options.first().or(input)).toBeVisible();
  if (await options.count()) await options.first().click();
  else {
    await input.fill('Hallo');
    await input.press('Enter');
  }
  await page.getByTestId('vocab-continue').click();
}

/** From the lesson player: new-word cards → quiz → summary of the quiz. */
export async function finishNewWords(page: Page) {
  const next = page.getByTestId('card-next');
  await expect(next).toBeVisible();
  while (await next.isVisible()) {
    const label = (await next.textContent()) ?? '';
    await next.click();
    if (label.includes('Zum Quiz')) break;
  }
  const summary = page.getByTestId('quiz-summary');
  for (let i = 0; i < 40 && !(await summary.isVisible()); i++) {
    await answerVocabItem(page);
  }
  await expect(summary).toBeVisible();
}

/** Submits whatever exercise is on screen with simple answers, then continues. */
export async function finishExercise(page: Page) {
  await expect(page.getByTestId('exercise-submit')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
  for (const group of await page.getByRole('radiogroup').all()) {
    await group.locator('label').first().click();
  }
  for (const input of await page.locator('input[id^="dict-"]').all()) {
    await input.fill('Ich heiße Anna.');
  }
  const writing = page.locator('textarea#writing');
  if (await writing.count()) {
    await writing.fill(
      'Hallo! Mein Name ist Ravi. Ich bin neu im Kurs und ich bin achtundzwanzig Jahre alt. Ich komme aus Indien. Wie heißt du? Bist du auch neu hier? Tschüss und bis morgen!',
    );
  }
  await expect(page.getByTestId('exercise-submit')).toBeEnabled();
  await page.getByTestId('exercise-submit').click();
  await page.getByTestId('exercise-continue').click();
}

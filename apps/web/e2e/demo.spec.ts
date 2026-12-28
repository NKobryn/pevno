import { expect, test } from '@playwright/test';

test('anyone can play against bots, alone and on one screen', async ({
  page,
}) => {
  test.slow(); // four questions, and the bots take their time
  await page.goto('/');
  await page.getByRole('button', { name: 'Спробувати з ботами' }).click();
  await page.getByLabel('Як тебе звати?').fill('Рекрутер');
  await page.getByRole('button', { name: 'Почати гру' }).click();

  for (const [option, next] of [
    ['Венера', 'Наступне питання'],
    ['Анкара', 'Наступне питання'],
    ['Три', 'Наступне питання'],
    ['"object"', 'Показати підсумки'],
  ]) {
    await page.getByRole('button', { name: option, exact: true }).click();
    await page.getByRole('button', { name: 'Точно знаю' }).click();
    // The bots answer by themselves, sooner than the timer runs out.
    await page.getByRole('button', { name: next }).click({ timeout: 12_000 });
  }
  await expect(
    page.getByRole('heading', { name: 'Твоя карта знань' }),
  ).toBeVisible();
  await expect(page.getByText('+400 балів')).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

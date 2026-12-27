import { expect, test } from '@playwright/test';

test('players join from their phones and the host sees it live', async ({
  page,
  browser,
}) => {
  await page.goto('/quizzes');
  await page.getByRole('button', { name: 'Спробувати без акаунта' }).click();
  await page.getByRole('button', { name: 'Відкрити приклад' }).click();
  await page.getByRole('button', { name: 'Провести гру' }).click();
  await expect(page).toHaveURL(/\/host\/\d{6}$/);
  const code = page.url().slice(-6);
  await expect(page.getByRole('img', { name: 'QR-код' })).toBeVisible();
  const names = page
    .getByRole('region', { name: 'Гравці' })
    .getByRole('listitem');

  // Another person's browser: no shared cookies or storage.
  const phone = await (await browser.newContext()).newPage();
  await phone.goto('/play');
  await phone.getByLabel('Код з екрана ведучого').fill('000 000');
  await phone.getByRole('button', { name: 'Далі' }).click();
  await expect(phone.getByText('Гри з таким кодом немає')).toBeVisible();
  await phone
    .getByLabel('Код з екрана ведучого')
    .fill(`${code.slice(0, 3)} ${code.slice(3)}`);
  await phone.getByRole('button', { name: 'Далі' }).click();
  await phone.getByLabel('Як тебе звати?').fill('Оля');
  await phone.getByRole('button', { name: 'Увійти в гру' }).click();
  await expect(phone.getByRole('heading', { name: 'Оля' })).toBeVisible();
  await expect(names).toHaveText(['Оля']);

  const second = await (await browser.newContext()).newPage();
  await second.goto(`/play/${code}`);
  await second.getByLabel('Як тебе звати?').fill('оля');
  await second.getByRole('button', { name: 'Увійти в гру' }).click();
  await expect(second.getByText('Таке ім’я вже є')).toBeVisible();
  await second.getByLabel('Як тебе звати?').fill('Іван');
  await second.getByRole('button', { name: 'Увійти в гру' }).click();
  await expect(names).toHaveCount(2);

  // The same phone comes back as the same player.
  await phone.goto('about:blank');
  await expect(names.filter({ hasText: 'Оля' })).toContainText('не на зв’язку');
  await phone.goto(`/play/${code}`);
  await expect(phone.getByRole('heading', { name: 'Оля' })).toBeVisible();
  await page.reload();
  await expect(names).toHaveCount(2);
  await expect(page.getByText('не на зв’язку')).toHaveCount(0);

  await page.getByRole('button', { name: 'Прибрати гравця Іван' }).click();
  await expect(second.getByText('Ведучий прибрав тебе з гри')).toBeVisible();
  await expect(names).toHaveText(['Оля']);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Закінчити' }).click();
  await page.getByRole('button', { name: 'Закінчити' }).click();
  await expect(phone.getByText('Гру закінчено')).toBeVisible();
  await expect(page).toHaveURL('/quizzes');
});

import { expect, test } from '@playwright/test';

test('a confident mistake costs points and is named', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Сідней' }).click();
  await page.getByRole('button', { name: 'Точно знаю' }).click();

  const demo = page.getByRole('region', { name: 'Спробуй одне питання' });
  await expect(demo.getByText('−100')).toBeVisible();
  await expect(demo.getByText('Хибна певність')).toBeVisible();

  await demo.getByRole('button', { name: 'Спробувати ще раз' }).click();
  await expect(demo.getByText('Обери відповідь')).toBeVisible();
});

test('the page reaches the game server and fits the screen', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText(
    'Ігровий сервер на зв’язку',
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

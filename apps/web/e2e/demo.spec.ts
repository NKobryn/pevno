import { expect, test } from '@playwright/test';

test('anyone can play with bots, host and phone on one screen', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Спробувати з ботами' }).click();
  await expect(page).toHaveURL(/\/host\/\d{6}$/);
  const phone = page.frameLocator('iframe[title="Телефон гравця"]');
  await phone.getByLabel('Як тебе звати?').fill('Рекрутер');
  await phone.getByRole('button', { name: 'Увійти в гру' }).click();
  const players = page.getByRole('region', { name: /Гравці/ });
  await expect(players.getByRole('listitem')).toHaveCount(7);

  await page.getByRole('button', { name: 'Почати гру' }).click();
  await phone.getByRole('button', { name: 'Венера' }).click();
  await phone.getByRole('button', { name: 'Точно знаю' }).click();
  // The bots answer by themselves, sooner than the timer runs out.
  await expect(phone.getByRole('heading', { name: '+100' })).toBeVisible({
    timeout: 12_000,
  });
  await expect(
    page.getByRole('button', { name: 'Наступне питання' }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

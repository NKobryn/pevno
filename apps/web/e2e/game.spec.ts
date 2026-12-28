import { type Browser, expect, test } from '@playwright/test';

async function join(browser: Browser, code: string, name: string) {
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(`/play/${code}`);
  await phone.getByLabel('Як тебе звати?').fill(name);
  await phone.getByRole('button', { name: 'Увійти в гру' }).click();
  await expect(phone.getByRole('heading', { name })).toBeVisible();
  return phone;
}

test('a whole game, from the first question to the final table', async ({
  page,
  browser,
}) => {
  await page.goto('/quizzes');
  await page.getByRole('button', { name: 'Спробувати без акаунта' }).click();
  await page.getByRole('button', { name: 'Відкрити приклад' }).click();
  // Two questions are enough.
  await page.getByRole('button', { name: 'Видалити' }).click();
  await page.getByRole('button', { name: 'Видалити' }).click();
  await page.getByRole('button', { name: 'Провести гру' }).click();
  await expect(page).toHaveURL(/\/host\/\d{6}$/);
  const start = page.getByRole('button', { name: 'Почати гру' });
  await expect(start).toBeDisabled();
  const code = page.url().slice(-6);
  const [ann, bob] = await Promise.all([
    join(browser, code, 'Анна'),
    join(browser, code, 'Богдан'),
  ]);

  await start.click();
  await expect(page.getByRole('timer')).toBeVisible();
  await ann.getByRole('button', { name: 'Три' }).click();
  await ann.getByRole('button', { name: 'Точно знаю' }).click();
  await expect(ann.getByText('Чекаємо на інших')).toBeVisible();
  await expect(page.getByText('Відповіли 1 з 2')).toBeVisible();

  // A reload in the middle of a question loses nothing.
  await ann.reload();
  await expect(ann.getByText('Чекаємо на інших')).toBeVisible();

  await bob.getByRole('button', { name: 'Одне' }).click();
  await bob.getByRole('button', { name: 'Точно знаю' }).click();
  await expect(ann.getByRole('heading', { name: '+100' })).toBeVisible();
  await expect(bob.getByRole('heading', { name: '−100' })).toBeVisible();
  await expect(bob.getByText('Хибна певність')).toBeVisible();
  await expect(page.getByText('Були певні, але помилилися: 1')).toBeVisible();

  await page.getByRole('button', { name: 'Наступне питання' }).click();
  await bob.getByRole('button', { name: '"object"' }).click();
  await bob.getByRole('button', { name: 'Вгадую' }).click();
  await page.getByRole('button', { name: 'Показати відповідь' }).click();
  await expect(ann.getByText('Без відповіді')).toBeVisible();
  await page.getByRole('button', { name: 'Показати підсумки' }).click();
  await expect(page.getByRole('row')).toContainText([
    'Місце',
    '1Анна+100',
    '2Богдан−50',
  ]);
  await expect(ann.getByRole('heading', { name: 'перемога' })).toBeVisible();

  await expect(page.getByRole('list').getByText('Анна')).toBeVisible();

  // Everyone gets their own map.
  const map = bob.getByRole('region', { name: 'Твоя карта знань' });
  await expect(map.getByRole('listitem').first()).toContainText('0Знання');
  await expect(map).toContainText('1Хибна певність');
  await expect(map).toContainText('правильно 0 з 1');
  await expect(
    bob
      .getByRole('region', { name: 'Варто повторити' })
      .getByRole('heading', { level: 3 }),
  ).toHaveCount(2);

  // Closing the game leaves the maps on the phones, even after a reload.
  await page.getByRole('button', { name: 'Закінчити' }).click();
  await expect(page).toHaveURL('/quizzes');
  await bob.reload();
  await expect(bob.getByRole('heading', { name: '2 місце' })).toBeVisible();

  // The host finds the results later and can delete them.
  await page.getByRole('link', { name: '2 гравці' }).click();
  await expect(
    page.getByRole('region', { name: 'Карта знань групи' }),
  ).toContainText('1Хибна певність');
  await expect(
    page
      .getByRole('region', { name: 'З чого почати розбір' })
      .getByRole('heading', { level: 3 })
      .first(),
  ).toBeVisible();
  for (const screen of [page, bob]) {
    const overflow = await screen.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
  await page.getByRole('button', { name: 'Видалити результати' }).click();
  await page.getByRole('button', { name: 'Видалити', exact: true }).click();
  await expect(page).toHaveURL('/quizzes');
  await expect(page.getByText('Проведені ігри')).toBeHidden();
});

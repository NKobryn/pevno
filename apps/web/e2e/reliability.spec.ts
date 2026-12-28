import { expect, test } from '@playwright/test';

test('the game survives a lost network and a closed host tab', async ({
  page,
  browser,
}) => {
  await page.goto('/quizzes');
  await page.getByRole('button', { name: 'Спробувати без акаунта' }).click();
  await page.getByRole('button', { name: 'Відкрити приклад' }).click();
  await page.getByRole('button', { name: 'Провести гру' }).click();
  await expect(page).toHaveURL(/\/host\/\d{6}$/);
  const code = page.url().slice(-6);

  const context = await browser.newContext();
  const phone = await context.newPage();
  // "Offline" in the browser does not break connections to localhost.
  let hasNetwork = true;
  let cut = () => Promise.resolve();
  await phone.routeWebSocket(/socket\.io/, (connection) => {
    if (!hasNetwork) return void connection.close();
    connection.connectToServer();
    cut = () => connection.close();
  });
  await phone.goto(`/play/${code}`);
  await phone.getByLabel('Як тебе звати?').fill('Оля');
  await phone.getByRole('button', { name: 'Увійти в гру' }).click();
  await expect(phone.getByRole('heading', { name: 'Оля' })).toBeVisible();

  // The host closes the tab by accident and finds the way back.
  await page.goto('/quizzes');
  await expect(phone.getByText('Ведучий не на зв’язку')).toBeVisible({
    timeout: 10_000,
  });
  await page.getByRole('link', { name: 'Повернутися до гри' }).click();
  await expect(phone.getByText('Ведучий не на зв’язку')).toBeHidden();
  await page.getByRole('button', { name: 'Почати гру' }).click();

  // An answer does not get through without the network, but is not lost.
  await phone.getByRole('button', { name: 'Венера' }).click();
  hasNetwork = false;
  await cut();
  await expect(phone.getByText('Зв’язок зник')).toBeVisible();
  await phone.getByRole('button', { name: 'Точно знаю' }).click();
  hasNetwork = true;
  await expect(phone.getByRole('heading', { name: '+100' })).toBeVisible({
    timeout: 12_000, // the timer would take 20 seconds
  });
});

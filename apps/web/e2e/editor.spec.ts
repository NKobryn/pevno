import { expect, type Page, test } from '@playwright/test';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

async function enter(page: Page) {
  await page.goto('/quizzes');
  await page.getByRole('button', { name: 'Спробувати без акаунта' }).click();
  await expect(page).toHaveURL('/quizzes');
}
const saved = (page: Page) =>
  expect(page.getByText('Збережено', { exact: true })).toBeVisible();
const tiles = (page: Page) =>
  page.getByRole('list', { name: 'Питання' }).getByRole('button');

test('a guest writes a quiz and finds it again', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Нова вікторина' }).click();
  await page.getByLabel('Назва вікторини').fill('Космос');
  await page.getByLabel('Текст питання').fill('Найбільша планета?');
  await page.getByLabel('Варіант 1', { exact: true }).fill('Юпітер');
  await page.getByLabel('Варіант 2', { exact: true }).fill('Сатурн');
  await expect(page.getByText('познач правильну відповідь')).toBeVisible();
  await page
    .getByRole('radio', { name: 'Варіант 1 правильний' })
    .check({ force: true });
  await expect(page.getByText('Щоб питання потрапило')).toBeHidden();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
  const picture = page.getByRole('img', { name: 'Картинка до питання' });
  await expect(picture).toBeVisible();
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);

  // Leaves at once: the last words must be saved on the way out.
  await page.getByLabel('Пояснення').fill('Він важчий за всі інші разом.');
  await page.getByRole('link', { name: 'Мої вікторини' }).click();
  await expect(page.getByText('1 питання')).toBeVisible();
  await page.getByRole('link', { name: 'Космос' }).click();
  await expect(page.getByLabel('Пояснення')).toHaveValue(
    'Він важчий за всі інші разом.',
  );
  await expect(picture).toBeVisible();

  await page.getByRole('link', { name: 'Мої вікторини' }).click();
  await page.getByRole('button', { name: 'Видалити «Космос»' }).click();
  await page.getByRole('button', { name: 'Видалити', exact: true }).click();
  await expect(page.getByText('Тут ще порожньо')).toBeVisible();
});

test('questions change places and come back after removal', async ({
  page,
  isMobile,
}) => {
  await enter(page);
  await page.getByRole('button', { name: 'Відкрити приклад' }).click();
  await expect(tiles(page)).toHaveCount(4);
  await expect(tiles(page).first()).toContainText('найгарячіша');

  if (isMobile) {
    await tiles(page).first().focus();
    await page.keyboard.press('Space');
    await expect(page.getByText('Питання взято, місце 1.')).toBeAttached();
    // The library measures the tiles first; nobody presses keys this fast.
    await page.waitForTimeout(200);
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText('Питання взято, місце 2.')).toBeAttached();
    await page.keyboard.press('Space');
  } else {
    await tiles(page).first().hover();
    await page.mouse.down();
    const target = (await tiles(page).nth(1).boundingBox())!;
    await page.mouse.move(target.x + 60, target.y + target.height / 2, {
      steps: 8,
    });
    await page.mouse.up();
  }
  await expect(tiles(page).nth(1)).toContainText('найгарячіша');
  await saved(page);

  await tiles(page).nth(1).click();
  await page.getByRole('button', { name: 'Видалити' }).click();
  await expect(tiles(page)).toHaveCount(3);
  await page.getByRole('button', { name: 'Повернути' }).click();
  await expect(tiles(page).nth(1)).toContainText('найгарячіша');
  await saved(page);

  await page.reload();
  await expect(tiles(page)).toHaveCount(4);
  await expect(tiles(page).nth(1)).toContainText('найгарячіша');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('an old tab does not overwrite newer work', async ({ page, context }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Відкрити приклад' }).click();
  await expect(tiles(page)).toHaveCount(4);
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByLabel('Назва вікторини').fill('Новіша');
  await saved(other);

  await page.getByLabel('Назва вікторини').fill('Старіша');
  await expect(page.getByText('змінено в іншій вкладці')).toBeVisible();
  await page.getByRole('button', { name: 'Відкрити новішу' }).click();
  await expect(page.getByLabel('Назва вікторини')).toHaveValue('Новіша');
});

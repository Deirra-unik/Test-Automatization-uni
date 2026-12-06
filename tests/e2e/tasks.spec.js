import { expect, test } from '@playwright/test';

test('створює завдання та знаходить його серед виконаних після перезавантаження', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Мої завдання' })).toBeVisible();
  await page.getByLabel('Нове завдання').fill('Підготувати PDF-звіт');
  const created = page.waitForResponse((response) => response.url().endsWith('/api/tasks')
    && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Додати' }).click();
  expect((await created).status()).toBe(201);

  await page.getByRole('checkbox', { name: 'Підготувати PDF-звіт' }).check();
  await page.getByRole('button', { name: 'Активні' }).click();
  await expect(page.getByRole('checkbox', { name: 'Підготувати PDF-звіт' })).toHaveCount(0);

  await page.reload();
  await page.getByRole('button', { name: 'Виконані' }).click();
  await expect(page.getByRole('checkbox', { name: 'Підготувати PDF-звіт' })).toBeChecked();
});

test('редагує та видаляє завдання через інтерфейс', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Нове завдання').fill('Чернетка');
  await page.getByRole('button', { name: 'Додати' }).click();
  const draft = page.getByRole('listitem').filter({ hasText: 'Чернетка' });
  await draft.getByRole('button', { name: 'Редагувати' }).click();
  await page.getByLabel('Редагування завдання').fill('Готовий звіт');
  await page.getByRole('button', { name: 'Зберегти' }).click();
  const report = page.getByRole('listitem').filter({ hasText: 'Готовий звіт' });
  await report.getByRole('button', { name: 'Видалити' }).click();
  await expect(report).toHaveCount(0);
  await expect(draft).toHaveCount(0);
});

test('показує помилку, якщо назва складається з пробілів', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Нове завдання').fill('   ');
  await page.getByRole('button', { name: 'Додати' }).click();
  await expect(page.getByRole('alert')).toHaveText('Введіть назву завдання.');
});

import { expect, test } from '@playwright/test';

test('renders the live world dashboard without browser errors', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('./');
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
  await expect(page.getByRole('heading', { name: '世界观测台' })).toBeVisible();
  await expect(page.locator('.world-map canvas')).toBeVisible();
  await expect(page.getByText('太初玄洲', { exact: true }).first()).toBeVisible();
  await expect(page.locator('.table-row').first()).toBeVisible();

  const viewportFits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(viewportFits).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true });
});

test('advances time and opens a cultivator profile', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: '世界观测台' })).toBeVisible();
  const initialDate = await page.locator('.world-clock strong').textContent();

  await page.getByRole('button', { name: '推进一个月' }).click();
  await expect(page.locator('.world-clock strong')).not.toHaveText(initialDate ?? '');

  await page.locator('.table-row').first().click();
  await expect(page.getByLabel('修士档案')).toBeVisible();
});

test('validates a configuration and creates a world from a preset', async ({ page }, testInfo) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: '世界观测台' })).toBeVisible();

  await page.getByRole('button', { name: '创世设置' }).click();
  await expect(page.getByRole('heading', { name: '创世设置' })).toBeVisible();
  await page.getByRole('radio', { name: /末法余晖/ }).click();
  await page.getByLabel('世界名称').fill('寂照玄洲');
  await expect(page.getByText('配置有效')).toBeVisible();
  await expect(page.getByText(/^fnv1a64-/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('creation.png'), fullPage: true });

  await page.getByRole('button', { name: '生成新世界' }).click();
  await expect(page.getByRole('heading', { name: '世界观测台' })).toBeVisible();
  await expect(page.getByText('寂照玄洲', { exact: true })).toBeVisible();
  await expect(page.locator('.metric').filter({ hasText: '在世修士' })).toContainText('880');
  await expect(page.locator('.world-map canvas')).toBeVisible();
});

test('browses and searches the registered content catalog', async ({ page }, testInfo) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: '世界观测台' })).toBeVisible();

  await page.getByRole('button', { name: '内容目录' }).click();
  await expect(page.getByRole('heading', { name: '内容目录' })).toBeVisible();
  await expect(page.getByText('太初基础内容')).toBeVisible();
  await page.getByRole('button', { name: '编辑数据包 太初基础内容' }).click();
  const editor = page.getByRole('dialog', { name: '编辑数据包' });
  await editor.getByLabel('名称', { exact: true }).fill('太初基础内容·修订');
  await editor.getByRole('button', { name: '应用修改' }).click();
  await expect(page.getByText('太初基础内容·修订', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: '境界' }).click();
  await expect(page.getByText('core:qi_refining')).toBeVisible();
  await page.getByPlaceholder('搜索内容 ID 或名称').fill('金丹');
  await expect(page.getByText('core:golden_core')).toBeVisible();
  await expect(page.getByText('core:qi_refining')).toHaveCount(0);

  const viewportFits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(viewportFits).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('catalog.png'), fullPage: true });
});

test('observes the faction economy and cultivator decisions', async ({ page }, testInfo) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: '世界观测台' })).toBeVisible();

  await page.getByRole('button', { name: '推进一个月' }).click();
  await page.getByRole('button', { name: '势力账本' }).click();
  await expect(page.getByRole('heading', { name: '势力账本' })).toBeVisible();
  await expect(page.getByText('总金库', { exact: true })).toBeVisible();
  await expect(page.locator('.faction-row').first()).toBeVisible();
  await expect(page.locator('.faction-row').first().locator('.faction-action')).not.toBeEmpty();

  const viewportFits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(viewportFits).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('factions.png'), fullPage: true });

  await page.getByRole('button', { name: '修士名录' }).click();
  await page.locator('.table-row').first().click();
  const drawer = page.getByLabel('修士档案');
  await expect(drawer.getByText('长期目标')).toBeVisible();
  await expect(drawer.getByText('当前行动')).toBeVisible();
});

import { expect, test } from '@playwright/test';
import { startIpne } from './helpers';

test('初回だけチュートリアルが出て、Esc で一時停止と再開ができる', async ({ page }) => {
  await startIpne(page, '戦士');
  const tutorial = page.getByRole('dialog', { name: 'チュートリアル' });
  await expect(tutorial).toBeVisible();
  await tutorial.getByRole('button', { name: '次へ' }).click();
  await expect(tutorial).toContainText('鍵がないと開きません');
  await tutorial.getByRole('button', { name: 'スキップ' }).click();
  await expect(tutorial).toBeHidden();

  const pause = page.getByRole('dialog', { name: '一時停止中' });
  await page.keyboard.press('Escape');
  await expect(pause).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(pause).toBeHidden();

  await startIpne(page, '戦士');
  await expect(tutorial).toBeHidden();
});

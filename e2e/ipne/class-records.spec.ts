import { expect, test } from '@playwright/test';
import { startIpne } from './helpers';

test('一度遊ぶと、再読込しても職業選択に最深到達が出る', async ({ page }) => {
  await startIpne(page, '盗賊');
  await page.reload();
  await page.getByText('タップしてゲームを開始').click();
  await page.getByRole('button', { name: 'ゲームを開始' }).click();
  await expect(page.getByRole('button', { name: /盗賊/ })).toContainText('最深到達: STAGE 1');
  await expect(page.getByRole('button', { name: /戦士/ })).toContainText('記録なし');
});

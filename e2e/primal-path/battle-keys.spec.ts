/**
 * E2E テスト: 戦闘中のキー操作
 */
import { test, expect } from '@playwright/test';
import { PrimalPathHelper } from '../helpers/primal-path-helper';

test('P で一時停止し、→ で速度を上げて再開できる', async ({ page }) => {
  const game = new PrimalPathHelper(page);
  await game.navigateToGame();
  await game.startRunAndReachBattle();

  await page.keyboard.press('p');
  await expect(page.getByText('PAUSED')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('PAUSED')).toBeHidden();
});

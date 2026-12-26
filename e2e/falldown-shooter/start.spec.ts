import { expect, test } from '@playwright/test';

test('開始してポーズし、続きから再開できる', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('game-notice-accepted:/falling-shooter', 'true')
  );
  await page.goto('/falling-shooter');

  const start = page.getByRole('button', { name: 'Start', exact: true });
  await start.click();
  await expect(start).toBeHidden();

  const pause = page.getByRole('button', { name: 'ゲームを一時停止' });
  const paused = page.getByRole('heading', { name: 'Paused' });
  await pause.click();
  await expect(paused).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(paused).toBeHidden();
});

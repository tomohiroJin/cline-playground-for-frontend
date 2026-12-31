import { expect, test } from '@playwright/test';

test('初回の説明を読んで始め、中断と再開ができる', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('game-notice-accepted:/risk-lcd', 'true'));
  await page.goto('/risk-lcd');
  const main = page.getByRole('main');
  await page.getByText('GAME START').click();

  const action = page.getByRole('button', { name: 'アクション' });
  for (const step of [1, 2, 3, 4]) {
    await expect(main.getByText(`TUTORIAL [${step}/4]`)).toBeVisible();
    // 2枚目は、危険なレーンから実際に動くと進める
    if (step === 2) await page.getByRole('button', { name: '左移動' }).click();
    // 3枚目は、待つレーンを選ぶと進める
    if (step === 3) await page.getByRole('button', { name: '右移動' }).click();
    await action.click();
  }
  await expect(main.getByText(/TUTORIAL \[/)).toBeHidden();

  const paused = main.getByText('PAUSE', { exact: true });
  await page.getByRole('button', { name: '中断' }).click();
  await expect(paused).toBeVisible();
  // 最初に選ばれている「再開」で戻る
  await action.click();
  await expect(paused).toBeHidden();
});

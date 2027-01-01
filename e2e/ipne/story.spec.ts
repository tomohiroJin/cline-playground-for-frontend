import { expect, test } from '@playwright/test';

test('プロローグは、押すまで待ち、最後まで読むとゲームが始まる', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => localStorage.setItem('game-notice-accepted:/ipne', 'true'));
  await page.goto('/ipne');
  await page.getByText('タップしてゲームを開始').click();
  await page.getByRole('button', { name: 'ゲームを開始' }).click();
  await page.getByAltText('戦士').click();
  // 本文は時間でも1行ずつ出る。絵の読み込みを待つ間に出そろうと、1回目の「次へ」で次の場面へ進むので、時計を止める
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.getByRole('button', { name: 'この職業で開始' }).click();

  const next = page.getByRole('button', { name: '次へ' });
  for (const title of ['四人目の席', '雑音', '札', '閉じた入口']) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    // 絵が実際に読み込めている
    await expect.poll(() => page.locator('img').first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    // 1回目で全文、2回目で次の場面
    await next.click();
    await expect(page.locator('[data-shown="false"]')).toHaveCount(0);
    await next.click();
  }
  await expect(page.getByRole('region', { name: 'ゲーム画面' })).toBeVisible();
});

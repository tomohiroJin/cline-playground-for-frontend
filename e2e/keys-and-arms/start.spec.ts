import { expect, test, type Page } from '@playwright/test';

const readCanvas = (page: Page) =>
  page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());

/** 画面は canvas だけなので、少し間を空けた2枚の絵が同じかどうかで動きを見る */
const isMoving = async (page: Page): Promise<boolean> => {
  const before = await readCanvas(page);
  await page.waitForTimeout(700);
  return (await readCanvas(page)) !== before;
};

test('ACT で始まり、PAUSE で画面が止まる', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('game-notice-accepted:/keys-and-arms', 'true')
  );
  await page.goto('/keys-and-arms');

  // タイトルでは PAUSE が効かず、動き続ける
  await page.getByRole('button', { name: 'PAUSE' }).click();
  await expect.poll(() => isMoving(page)).toBe(true);

  await page.getByRole('button', { name: 'ACT' }).click();
  // 開始の切替画面が終わってから止める。遊んでいる間だけ PAUSE が効く
  await expect(async () => {
    await page.getByRole('button', { name: 'PAUSE' }).click();
    expect(await isMoving(page)).toBe(false);
  }).toPass({ timeout: 20_000 });
});

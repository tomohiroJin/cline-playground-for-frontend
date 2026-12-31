/**
 * E2E テスト: Deep Sea Interceptor の操作とポーズ
 *
 * スマートフォンの大きさで、2本の指の操作とポーズを確かめる。
 */
import { test, expect } from '@playwright/test';
import type { Locator } from '@playwright/test';

const center = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('要素が画面にありません');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width };
};

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test('斜めに動きながら撃ち続けられ、ポーズ中は画面が進まない', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('game-notice-accepted:/deep-sea-shooter', 'true'));
  await page.goto('/deep-sea-shooter', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'START GAME' }).tap();

  const stage = page.getByRole('region', { name: '深海シューティングゲーム画面' });
  for (const name of ['SHOT', 'CHARGE']) await expect(page.getByRole('button', { name })).toBeVisible();
  const player = stage.getByTestId('player');
  const start = await center(player);
  const stick = await center(page.getByRole('group', { name: '移動スティック' }));
  const shot = await center(page.getByRole('button', { name: 'SHOT' }));

  // 1本目の指で SHOT、2本目の指でスティックを左上へ倒したままにする
  const touch = await page.context().newCDPSession(page);
  const shotPoint = { x: shot.x, y: shot.y, id: 1 };
  const stickPoint = { x: stick.x - stick.width * 0.3, y: stick.y - stick.width * 0.3, id: 2 };
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [shotPoint] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [shotPoint, stickPoint] });
  await expect.poll(async () => (await center(player)).x).toBeLessThan(start.x - 20);
  expect((await center(player)).y).toBeLessThan(start.y - 10);
  await expect.poll(() => stage.getByTestId('player-bullet').count()).toBeGreaterThan(1);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

  await page.getByRole('button', { name: 'ポーズ' }).tap();
  await expect(page.getByRole('dialog', { name: 'ポーズ中' })).toBeVisible();
  const frozen = await stage.innerHTML();
  await page.waitForTimeout(500);
  expect(await stage.innerHTML()).toBe(frozen);

  await page.getByRole('button', { name: '再開' }).tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => stage.innerHTML()).not.toBe(frozen);
});

test.describe('PC の画面', () => {
  test.use({ viewport: { width: 1280, height: 900 }, hasTouch: false });

  test('キーで遊ぶ間は操作ボタンを出さず、ポーズ画面で出せること', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('game-notice-accepted:/deep-sea-shooter', 'true'));
    await page.goto('/deep-sea-shooter', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'START GAME' }).click();
    const controls = page.getByRole('group', { name: '移動スティック' })
      .or(page.getByRole('button', { name: /^(SHOT|CHARGE)$/ }));

    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('player')).toBeVisible();
    await expect(controls).toHaveCount(0);

    await page.keyboard.press('p');
    await page.getByRole('button', { name: '画面の操作ボタン: 隠す' }).click();
    await page.getByRole('button', { name: '再開' }).click();
    await expect(controls).toHaveCount(3);
  });
});

/**
 * 百鬼うつし・暁 E2E: スワイプ、次の3手分の位置、明朝体の読み込み
 *
 * 番号 20261225 の亥の刻: 鬼は右端の3行目 (6,3) から西へ進み、門の前で北へ折れる（survive-boar-hour.spec.ts と同じ盤面）。
 */
import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const GAME_URL = '/hyakki-akatsuki?e2e=1&seed=20261225';

const cellAt = (page: Page, x: number, y: number): Locator => page.locator(`[data-x="${x}"][data-y="${y}"]`);
const playerAt = (page: Page, x: number, y: number): Locator => cellAt(page, x, y).locator('[data-piece="player"]');

/** 盤面の中央から (dx, dy) だけ指を動かして離す */
const swipe = (page: Page, dx: number, dy: number): Promise<void> =>
  page.getByRole('group', { name: '辻の盤面' }).evaluate(
    (board, [moveX, moveY]) => {
      const box = board.getBoundingClientRect();
      const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      const touchAt = (x: number, y: number): Touch => new Touch({ identifier: 1, target: board, clientX: x, clientY: y });
      const start = touchAt(from.x, from.y);
      const end = touchAt(from.x + moveX, from.y + moveY);
      board.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [start], changedTouches: [start] }));
      board.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: [end] }));
    },
    [dx, dy]
  );

const trailCells = (page: Page): Promise<string[]> =>
  page
    .locator('[data-trail]')
    .evaluateAll((cells) => cells.map((cell) => `${cell.getAttribute('data-trail')}@${cell.getAttribute('data-x')},${cell.getAttribute('data-y')}`).sort());

test.describe('百鬼うつし・暁 - スマホの操作と先読みの表示', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('スワイプで1手動き、30px に満たない動きでは動かない', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(GAME_URL);
    await page.getByRole('button', { name: '辻へ出る' }).click();
    const status = page.getByRole('status');
    await expect(playerAt(page, 3, 3)).toBeVisible();

    await swipe(page, 0, 60);
    await expect(playerAt(page, 3, 4)).toBeVisible();
    await expect(status).toHaveText('残り 11 手');

    await swipe(page, -45, 10);
    await expect(playerAt(page, 2, 4)).toBeVisible();
    await expect(status).toHaveText('残り 10 手');

    // 短い動きは、手として数えない
    await swipe(page, 20, 0);
    await expect(playerAt(page, 2, 4)).toBeVisible();
    await expect(status).toHaveText('残り 10 手');

    // タップ（隣のマス）も、これまでどおり効く
    await cellAt(page, 2, 5).tap();
    await expect(playerAt(page, 2, 5)).toBeVisible();
    await expect(status).toHaveText('残り 9 手');

    // 盤面の上では、指の動きで画面を動かさない
    expect(await page.getByRole('group', { name: '辻の盤面' }).evaluate((board) => getComputedStyle(board).touchAction)).toBe('none');
    expect(errors).toEqual([]);
  });
});

test.describe('百鬼うつし・暁 - 先読みの表示とフォント', () => {
  test('札にマウスを乗せると、次の3手分の位置に数字が出て、離すと消える', async ({ page }) => {
    await page.goto(GAME_URL);
    await page.getByRole('button', { name: '辻へ出る' }).click();

    await page.locator('[data-piece="yokai"][data-yokai="oni"]').hover();
    // 鬼は (6,3) から西へ1マスずつ進む
    expect(await trailCells(page)).toEqual(['1@5,3', '2@4,3', '3@3,3']);

    await page.mouse.move(0, 0);
    await expect(page.locator('[data-trail]')).toHaveCount(0);
  });

  test('明朝体（Shippori Mincho）のスタイルを、このゲームのページでだけ読み込む', async ({ page }) => {
    await page.goto(GAME_URL);
    await page.getByRole('button', { name: '辻へ出る' }).click();
    const fontLinks = page.locator('link[rel="stylesheet"][href*="Shippori+Mincho"]');

    await expect(fontLinks).toHaveCount(1);
    await expect(fontLinks).toHaveAttribute('href', 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@400;700&display=swap');
    expect(await page.locator('[data-piece="player"]').evaluate((piece) => getComputedStyle(piece).fontFamily)).toContain('Shippori Mincho');
  });
});

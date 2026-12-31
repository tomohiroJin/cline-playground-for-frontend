/**
 * 百鬼うつし・暁 E2E: 見た目だけの目印（大路・小路・格子戸）と、スマホ幅でのスクロール
 *
 * 盤面の上では、指の動きをスワイプ（1手）として受け取るので、画面は動かない。
 * 盤面の外（上の表示や、下のボタンのあたり）に指を置けば、凡例や「屏風」まで動かせる。
 */
import { test, expect } from '@playwright/test';
import type { CDPSession, Page } from '@playwright/test';

const GAME_URL = '/hyakki-akatsuki?e2e=1&seed=20261225';
const BOARD = '[role="group"][aria-label="辻の盤面"]';

const roadCount = (page: Page, kind: string): Promise<number> => page.locator(`[data-road="${kind}"]`).count();

/** 指を (x, y) に置いて、上へ distance だけ動かして離す（本物のタッチ入力） */
const dragUp = async (page: Page, cdp: CDPSession, x: number, y: number, distance: number): Promise<void> => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 10; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - (distance * step) / 10 }] });
    await page.waitForTimeout(12);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

const scrollY = (page: Page): Promise<number> => page.evaluate(() => Math.round(window.scrollY));

test.describe('百鬼うつし・暁 - 見た目だけの目印', () => {
  test('亥の刻は右端の列が大路、子の刻は大路1本と小路2本と、外枠の格子戸。どのマスも入れる', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(GAME_URL);
    await page.getByRole('button', { name: '辻へ出る' }).click();

    // 亥の刻: 塀の下の、右端の6マスが大路。通れないマス（塀・門）には道の目印を付けない
    expect(await roadCount(page, 'oji')).toBe(6);
    expect(await roadCount(page, 'koji')).toBe(0);
    await expect(page.locator('[data-road]:not([data-terrain="ground"])')).toHaveCount(0);
    await expect(page.locator(BOARD)).not.toHaveAttribute('data-lattice', 'true');

    // 亥の刻を生き延びて、子の刻へ
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowUp']) await page.keyboard.press(key);
    for (let turn = 0; turn < 2; turn += 1) await page.getByRole('button', { name: 'どっこいしょ' }).click();
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key);
    await page.getByRole('button', { name: 'どっこいしょ' }).click();
    await page.keyboard.press('ArrowUp');
    await page.getByRole('button', { name: '子の刻へ' }).click();
    await page.getByRole('button', { name: '辻へ出る' }).click();

    // 子の刻: まんなかの縦1本が大路、横の2本が小路。格子戸は盤面の外枠だけ
    await expect(page.locator(BOARD)).toHaveAttribute('data-lattice', 'true');
    expect(await roadCount(page, 'oji')).toBe(7);
    expect(await roadCount(page, 'koji')).toBe(12);
    await expect(page.locator('[data-terrain]:not([data-terrain="ground"])')).toHaveCount(0);

    // 道でないマスへも、ふつうに動ける
    await page.locator('[data-x="2"][data-y="3"]').click();
    await expect(page.locator('[data-x="2"][data-y="3"] [data-piece="player"]')).toBeVisible();
    await expect(page.locator('[data-x="2"][data-y="3"]')).not.toHaveAttribute('data-road', /.+/u);
    expect(errors).toEqual([]);
  });
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
]) {
  test.describe(`百鬼うつし・暁 - スクロール（${viewport.width}×${viewport.height}）`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('盤面の外に指を置けば凡例まで届き、盤面の上のなぞりは1手になって画面は動かない', async ({ page }) => {
      await page.goto(GAME_URL);
      await page.getByRole('button', { name: '辻へ出る' }).click();
      await expect(page.locator('[data-piece="player"]')).toBeVisible();
      const cdp = await page.context().newCDPSession(page);
      const boardBox = async (): Promise<{ top: number; bottom: number }> =>
        page.locator(BOARD).evaluate((board) => {
          const box = board.getBoundingClientRect();
          return { top: box.top, bottom: box.bottom };
        });

      // 盤面の外に、指を置ける高さが残っている（盤面は画面の高さより十分に小さい）
      const first = await boardBox();
      expect(viewport.height - (first.bottom - first.top)).toBeGreaterThanOrEqual(280);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);

      // 盤面の上（題名のあたり）をなぞると、画面が動く。手は進まない
      await dragUp(page, cdp, viewport.width / 2, first.top - 60, 150);
      await expect.poll(() => scrollY(page)).toBeGreaterThan(50);
      await expect(page.getByRole('status')).toHaveText('残り 12 手');

      // 盤面の外だけをなぞって、いちばん下の凡例まで届く
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const box = await boardBox();
        const below = viewport.height - Math.max(box.bottom, 0);
        const y = below >= 40 ? viewport.height - below / 2 : box.top / 2;
        await dragUp(page, cdp, viewport.width / 2, y, Math.min(160, y - 4));
        await page.waitForTimeout(300);
        if (await page.evaluate(() => window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 1)) break;
      }
      await expect(page.getByText('朱の斜線と「×」は、次の手で危険になるマス。', { exact: false })).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('button', { name: '屏風' })).toBeInViewport();
      await expect(page.getByRole('status')).toHaveText('残り 12 手');

      // 盤面の上をなぞると、画面は動かず、1手として数える
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect.poll(() => scrollY(page)).toBe(0);
      const box = await boardBox();
      await dragUp(page, cdp, viewport.width / 2, (box.top + Math.min(box.bottom, viewport.height)) / 2, 80);
      await expect(page.getByRole('status')).toHaveText('残り 11 手');
      expect(await scrollY(page)).toBe(0);
    });
  });
}

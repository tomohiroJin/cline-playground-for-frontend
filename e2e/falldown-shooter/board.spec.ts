import { expect, test } from '@playwright/test';

/** 盤面のマス数（横×縦） */
const COLS = 12;
const ROWS = 18;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('game-notice-accepted:/falling-shooter', 'true')
  );
});

for (const [name, viewport] of [
  ['PC', { width: 1280, height: 900 }],
  ['背の低い PC', { width: 1366, height: 680 }],
  ['スマホ', { width: 390, height: 844 }],
] as const) {
  test(`${name}の幅で、右端と最下段のマスが枠に隠れない`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/falling-shooter');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    for (let i = 0; i < COLS; i++) await page.keyboard.press('ArrowRight');

    // 枠の内側の広さと、右端の自機まで入れたときに要る広さ
    const board = await page
      .getByRole('region', { name: 'シューティングパズルゲーム画面' })
      .evaluate(el => ({ width: el.clientWidth, height: el.clientHeight, needed: el.scrollWidth }));
    expect(board.needed).toBe(board.width);
    expect(board.height / ROWS).toBe(board.width / COLS);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  });
}

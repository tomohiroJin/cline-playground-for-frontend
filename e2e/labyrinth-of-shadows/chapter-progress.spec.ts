/**
 * E2E: 一度脱出して手記を見つけた後のタイトルで、続きの表示と手記の読み返しができ、
 * どの大きさの画面にも収まることの確認
 */
import { test, expect } from '@playwright/test';

const SCREENS = [
  { name: 'PC', width: 1366, height: 680 },
  { name: '縦 320×568', width: 320, height: 568 },
  { name: '横 568×320', width: 568, height: 320 },
];

for (const { name, width, height } of SCREENS) {
  test(`${name}で、「つづく」と見つけた手記が読める`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() =>
      localStorage.setItem('labyrinth_of_shadows_progress', JSON.stringify({ chapterCleared: true, notes: [0, 4] })));
    await page.goto('/maze-horror?e2e=1');

    for (const part of [page.getByRole('heading', { name: '迷宮の影' }), page.getByText(/つづく/), page.getByText('上級'), page.getByRole('button', { name: /遊び方/ })]) {
      await expect(part).toBeInViewport({ ratio: 1 });
    }

    await page.getByRole('button', { name: '手記 2 / 6' }).click();
    const journal = page.getByRole('dialog', { name: '手記' });
    await expect(journal.getByText('五枚目　影')).toBeAttached();
    await expect(journal.getByText('まだ見つけていない')).toHaveCount(4);
    await expect(journal.getByRole('button', { name: '閉じる' })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(journal).toHaveCount(0);
  });
}

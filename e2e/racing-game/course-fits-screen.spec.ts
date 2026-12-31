/**
 * 走っている間、コース全体（下端のスタート位置を含む）が画面に収まることの確認
 */
import { test, expect } from '@playwright/test';

for (const [name, viewport] of [
  ['スマホ', { width: 390, height: 844 }],
  ['PC', { width: 1280, height: 900 }],
  ['ノート PC', { width: 1366, height: 768 }],
  ['背の低い PC', { width: 1366, height: 680 }],
] as const) {
  test(`${name}では、スクロールせずにコース全体が見える`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/racing?e2e=1');
    const start = page.getByRole('button', { name: '🏁 スタート!' });
    await start.click();
    await expect(start).toHaveCount(0);
    await expect(page.locator('canvas')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

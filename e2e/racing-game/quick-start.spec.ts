/**
 * 開いて1回の操作で CPU 戦が始まり、結果に両者のタイムと差が出て、
 * 「もういちど」の1回の操作で走り直せることの確認
 */
import { test, expect, type Page } from '@playwright/test';

const startButton = (page: Page) => page.getByRole('button', { name: '🏁 スタート!' });

for (const [name, viewport] of [
  ['スマホ', { width: 390, height: 844 }],
  ['PC', { width: 1280, height: 900 }],
  ['背の低い PC', { width: 1366, height: 680 }],
] as const) {
  test(`${name}では、スクロールせずにスタートが見える`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/racing?e2e=1');
    await expect(startButton(page)).toBeInViewport({ ratio: 1 });
    await expect(page.getByText('車は自動で進む。曲がるだけ。内側ほど速い')).toBeInViewport({ ratio: 1 });
    // 押せる位置に、ほかの物が重なっていない
    await startButton(page).click({ trial: true });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test('CPU 戦を最後まで走ると、両者のタイムと差が出て、すぐに走り直せる', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/racing?e2e=1');
  await page.getByText('⚙️ 設定（', { exact: false }).click();
  await page.getByRole('button', { name: '1周' }).click();
  await startButton(page).click();
  await expect(startButton(page)).toHaveCount(0);

  // 曲がらなくても、CPU がゴールすれば結果が出る
  const table = page.getByRole('table', { name: 'タイム' });
  await expect(table).toBeVisible({ timeout: 60_000 });
  await expect(table.getByRole('row', { name: /^タイム/ })).toHaveText(/\d:\d\d\.\d.*\d:\d\d\.\d/);
  await expect(page.getByText(/^差 \d+\.\d\d秒$/)).toBeVisible();

  await page.getByRole('button', { name: '🔄 もういちど' }).click();
  await expect(table).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'ポーズ' })).toBeVisible();
});

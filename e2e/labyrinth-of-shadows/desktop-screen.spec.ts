/**
 * E2E: PC の画面では、迷宮が画面いっぱいに広がり、タッチのボタンが重ならないことの確認
 */
import { test, expect } from '@playwright/test';

// 共通設定は GPU もソフトウェア描画も切っているが、このゲームは WebGL が無いとプレイ画面を出せない
test.use({
  launchOptions: { args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] },
});

for (const viewport of [{ width: 1280, height: 900 }, { width: 1366, height: 680 }]) {
  test(`${viewport.width}×${viewport.height} で、迷宮が画面いっぱいに広がり、操作ボタンが出ない`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/maze-horror?e2e=1');
    await page.getByText('初級').click();
    await page.getByText('スキップ').click();

    await expect(page.getByTestId('minimap')).toBeVisible();
    await expect(page.getByTestId('controls')).toHaveCount(0);
    // ソフトウェア描画では最初のフレームが遅いので、反映を長めに待つ
    await expect
      .poll(() => page.locator('canvas').first().boundingBox(), { timeout: 20_000 })
      .toEqual({ x: 0, y: 0, ...viewport });
  });
}

/**
 * E2E: マウス視点の固定が外れると、1回でポーズになることの確認
 *
 * 固定中の Esc は、実機ではブラウザが解除だけに使い、ページにキー入力が届かないことがある。
 * 自動操作の Esc はブラウザのこの処理を通らないので、固定だけを外して同じ状態を作る。
 */
import { test, expect } from '@playwright/test';

// 共通設定は GPU もソフトウェア描画も切っているが、このゲームは WebGL が無いとプレイ画面を出せない
test.use({
  viewport: { width: 1280, height: 900 },
  launchOptions: { args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] },
});

test('マウス視点の固定が外れるとポーズになり、「再開」で続けられる', async ({ page }) => {
  await page.goto('/maze-horror?e2e=1');
  await page.getByText('初級').click();
  await page.getByText('スキップ').click();
  await expect(page.getByTestId('minimap')).toBeVisible();

  const slow = { timeout: 20_000 };
  await page.mouse.click(640, 450);
  await expect.poll(() => page.evaluate(() => document.pointerLockElement !== null), slow).toBe(true);
  const resume = page.getByRole('button', { name: /再開/ });
  await expect(resume).toBeHidden();

  await page.evaluate(() => document.exitPointerLock());
  await expect(resume).toBeVisible(slow);
  await resume.click();
  await expect(resume).toBeHidden(slow);
});

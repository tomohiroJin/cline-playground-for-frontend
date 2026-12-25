/**
 * E2E: スマートフォンの画面で、タッチだけで小石を投げ、ポーズして再開できることの確認
 */
import { test, expect } from '@playwright/test';

// 共通設定は GPU もソフトウェア描画も切っているが、このゲームは WebGL が無いとプレイ画面を出せない
test.use({
  hasTouch: true,
  viewport: { width: 390, height: 844 },
  launchOptions: { args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] },
});

test('タッチで小石を投げ、ポーズして再開できる', async ({ page }) => {
  await page.goto('/maze-horror?e2e=1');
  await page.getByText('初級').tap();
  await page.getByText('スキップ').tap();

  // ソフトウェア描画では1フレームが遅いので、反映を長めに待つ
  const slow = { timeout: 20_000 };
  await page.getByRole('button', { name: '小石 x3' }).tap(slow);
  await expect(page.getByRole('button', { name: '小石 x2' })).toBeVisible(slow);

  await page.getByRole('button', { name: 'ポーズ' }).tap();
  const resume = page.getByRole('button', { name: /再開/ });
  await expect(resume).toBeVisible();
  await resume.tap();
  await expect(resume).toBeHidden();

  // 再開後も操作が効く
  await page.getByRole('button', { name: '小石 x2' }).tap();
  await expect(page.getByRole('button', { name: '小石 x1' })).toBeVisible(slow);
});

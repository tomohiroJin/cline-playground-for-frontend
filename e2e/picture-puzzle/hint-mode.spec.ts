/**
 * ヒントモード E2E テスト
 *
 * ヒントの表示/非表示の切り替えと、見本の絵の全体が見えることを検証する。
 */
import { test, expect } from '@playwright/test';
import { PuzzlePage } from './helpers/puzzle-page';

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
  { width: 1366, height: 680 },
]) {
  test.describe(`ヒントモード ${viewport.width}x${viewport.height}`, () => {
    let puzzlePage: PuzzlePage;

    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport);
      puzzlePage = new PuzzlePage(page);
      await puzzlePage.navigate();
      // 3×3 を使用（2×2 はシャッフル後に即完成する確率があり、完成状態ではヒント非表示）
      await puzzlePage.setupAndStartGame(3);
    });

    test('ヒント表示/非表示の切り替え', async ({ page }) => {
      await puzzlePage.expectGameScreen();
      await puzzlePage.expectHintHidden();

      await puzzlePage.toggleHint();
      await puzzlePage.expectHintVisible();
      await expect(page.getByRole('button', { name: 'ヒントを隠す' })).toBeVisible();

      await puzzlePage.toggleHint();
      await puzzlePage.expectHintHidden();
      await expect(page.getByRole('button', { name: 'ヒントを表示' })).toBeVisible();
    });

    test('見本の絵は、ピースに隠れず全体が画面に見える', async ({ page }) => {
      await puzzlePage.toggleHint();
      const hint = page.getByTitle('ヒント画像');
      await expect(hint).toBeInViewport({ ratio: 1 });

      // 見本の四隅と中央で、いちばん手前にあるのが見本そのものである
      const covered = await hint.evaluate(el => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return [[0.05, 0.05], [0.95, 0.05], [0.5, 0.5], [0.05, 0.95], [0.95, 0.95]].filter(
          ([x, y]) => document.elementFromPoint(left + width * x, top + height * y) !== el
        );
      });
      expect(covered).toEqual([]);
    });
  });
}

/**
 * テーマアンロック E2E テスト
 *
 * 初期テーマの表示とロックされたテーマの表示を検証する。
 */
import { test, expect } from '@playwright/test';
import { PuzzlePage } from './helpers/puzzle-page';

test.describe('テーマアンロック', () => {
  let puzzlePage: PuzzlePage;

  test.beforeEach(async ({ page }) => {
    puzzlePage = new PuzzlePage(page);
    await puzzlePage.navigate();
    await puzzlePage.startFromTitle();
  });

  test('初期テーマの画像が選択可能', async () => {
    // Assert: テーマセレクターに画像が表示されている
    const images = puzzlePage.page.locator('img[alt]');
    const imageCount = await images.count();
    expect(imageCount).toBeGreaterThan(0);
  });

  test('ロックされたテーマにはロックアイコンが表示される', async () => {
    // Assert: ロック表示（🔒）を含むボタンが存在する
    const lockButtons = puzzlePage.page.getByRole('button', { name: /🔒/ });
    const lockCount = await lockButtons.count();
    expect(lockCount).toBeGreaterThan(0);
  });

  test('以前の条件で解放済みのテーマは開いたままで、新しい人には条件が見える', async ({ page }) => {
    await expect(page.getByText(/海と空: 3×3以上を5回クリアで解放/)).toBeVisible();

    // 以前の版で 10 回クリアした人の保存データにして、開き直す
    await page.evaluate(() => {
      localStorage.removeItem('puzzle_kept_themes');
      localStorage.setItem('puzzle_total_clears', '10');
    });
    await page.reload();
    await puzzlePage.startFromTitle();
    await page.getByRole('button', { name: '四季', exact: true }).click();
    await expect(page.getByAltText('桜並木の小道')).toBeVisible();
  });
});

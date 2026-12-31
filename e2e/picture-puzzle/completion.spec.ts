/**
 * パズル完成 E2E テスト
 *
 * デバッグモードを使ったパズル完成とリザルト画面の表示を検証する。
 */
import { test, expect } from '@playwright/test';
import { PuzzlePage } from './helpers/puzzle-page';

test.describe('パズル完成', () => {
  let puzzlePage: PuzzlePage;

  test.beforeEach(async ({ page }) => {
    puzzlePage = new PuzzlePage(page);
    await puzzlePage.navigate();
  });

  test('デバッグモードでパズルを完成させるとリザルト画面が表示される', async () => {
    // Arrange: デバッグモードを有効化してゲームを開始
    await puzzlePage.activateDebugMode();
    await puzzlePage.setupAndStartGame(2);
    await puzzlePage.expectGameScreen();

    // Act: デバッグ機能でパズルを完成させる
    await puzzlePage.completePuzzleForDebug();

    // Assert: リザルト画面が表示される
    await puzzlePage.expectResultScreen();
  });

  test('リザルト画面から設定に戻る', async () => {
    // Arrange: デバッグモードでパズルを完成させる
    await puzzlePage.activateDebugMode();
    await puzzlePage.setupAndStartGame(2);
    await puzzlePage.completePuzzleForDebug();
    await puzzlePage.expectResultScreen();

    // Act: 設定に戻る
    await puzzlePage.endGame();

    // Assert: セットアップ画面に戻る
    await puzzlePage.expectSetupScreen();
  });
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
  { width: 1366, height: 680 },
]) {
  test(`${viewport.width}x${viewport.height}: 完成した絵が見え続け、結果から動画と次の作品へ1回で進める`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const puzzlePage = new PuzzlePage(page);
    await puzzlePage.navigate();
    await puzzlePage.activateDebugMode();
    await puzzlePage.setupAndStartGame(3);
    await puzzlePage.completePuzzleForDebug();

    // 完成から2秒後は、まだ絵だけを見せている
    await page.waitForTimeout(2_000);
    await expect(page.getByTestId('result-screen')).toBeHidden();

    // 待っていれば結果が出る。絵には重ならず、横にもはみ出さない
    await puzzlePage.expectResultScreen();
    const board = await page.getByTitle('ボードグリッド').boundingBox();
    const result = await page.getByTestId('result-screen').boundingBox();
    if (!board || !result) throw new Error('盤面か結果が見つかりません');
    const beside = result.x >= board.x + board.width;
    const below = result.y >= board.y + board.height;
    expect(beside || below).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width
    );

    // 1回押すだけで、動画が消音で動き出し、画面の中に見える
    await page.getByRole('button', { name: 'この絵を動かす' }).click();
    const video = page.getByTitle('動く絵');
    await expect(video).toBeInViewport({ ratio: 0.9 });
    expect(await video.evaluate((el: HTMLVideoElement) => el.muted)).toBe(true);

    // 1回押すだけで、次の未収蔵の作品が始まる
    await page.getByRole('button', { name: '次の1枚「月明かりのダンサー」' }).click();
    await puzzlePage.expectGameScreen();
    await expect(video).toBeHidden();
  });
}

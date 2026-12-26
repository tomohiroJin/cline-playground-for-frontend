/**
 * 「本日の一枚」と鑑定チャレンジの E2E テスト
 *
 * 記録が再読み込みの後も残ることと、「本日の一枚」が同じ配置に戻ることを検証する。
 */
import { test, expect } from '@playwright/test';
import { PuzzlePage } from './helpers/puzzle-page';

test.describe('遊び方ごとの記録', () => {
  let puzzlePage: PuzzlePage;

  test.beforeEach(async ({ page }) => {
    puzzlePage = new PuzzlePage(page);
    await puzzlePage.navigate();
    await puzzlePage.activateDebugMode();
  });

  test('本日の一枚: もう一度で同じ配置に戻り、再読み込みしても挑戦済みが見える', async ({ page }) => {
    await page.getByRole('button', { name: '本日の一枚' }).click();
    await expect(page.getByTestId('daily-banner')).toBeVisible();
    const initialRate = await page.getByText(/正解率/).textContent();

    await puzzlePage.completePuzzleForDebug();
    await puzzlePage.clickRetry();
    await expect(page.getByText(/正解率/)).toHaveText(initialRate ?? '');

    await puzzlePage.completePuzzleForDebug();
    await page.reload();
    await expect(page.getByTestId('daily-status')).toContainText('挑戦済み');
  });

  test('鑑定チャレンジ: 条件がプレイ中に見え、メダルが収蔵目録に残る', async ({ page }) => {
    await page.getByRole('button', { name: '鑑定チャレンジ' }).click();
    await puzzlePage.selectFirstImage();
    await puzzlePage.selectDifficulty(3);
    await puzzlePage.clickStartPuzzle();
    await expect(page.getByTestId('challenge-banner')).toContainText('手数 40手以内（残り 40手）');

    await puzzlePage.completePuzzleForDebug();
    await page.reload();
    await page.getByRole('button', { name: '収蔵目録を見る' }).click();
    await expect(page.getByText('鑑定メダル 金 3×3')).toBeVisible();
  });
});

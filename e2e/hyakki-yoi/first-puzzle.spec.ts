/**
 * 百鬼うつし・宵 最初の縦切りの E2E
 *
 * 5×5 の固定問題を数字のとおりに塗ると、完成の表示が出ることを確かめる。
 */
import { test, expect, type Page } from '@playwright/test';

/** 固定問題（傘）の答え。[行, 列] を1始まりで並べる */
const SOLUTION_CELLS = [
  [1, 3],
  [2, 2], [2, 3], [2, 4],
  [3, 1], [3, 2], [3, 3], [3, 4], [3, 5],
  [4, 3],
  [5, 2], [5, 3],
] as const;

/** 当たり判定の下限（CSS px）。decisions.md による */
const MIN_HIT_SIZE_PX = 24;
/** 地の色（漆黒 #0d0015） */
const SHIKKOKU_RGB = 'rgb(13, 0, 21)';

const cellAt = (page: Page, row: number, col: number) =>
  page.getByRole('button', { name: `${row}行${col}列`, exact: true });

test.describe('百鬼うつし・宵 5×5 の固定問題', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/hyakki-yoi');
    // 遊ぶ前の注意書きを閉じる
    await page.getByRole('dialog', { name: 'ゲーム注意事項' }).getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('button', { name: /^\d行\d列$/ })).toHaveCount(25);
  });

  test('数字のとおりに盤面を塗ると完成の表示が出る', async ({ page }) => {
    // Arrange: はじめは完成していない
    await expect(page.getByRole('status')).toHaveText('');

    // Act: 答えのマスを順にクリックして塗る
    for (const [row, col] of SOLUTION_CELLS) {
      await cellAt(page, row, col).click();
    }

    // Assert: 完成の表示が出る
    await expect(page.getByRole('status')).toHaveText('完成');
  });

  test('マスは 24px 以上で、端をクリックしても塗れる。地は漆黒', async ({ page }) => {
    const cell = cellAt(page, 1, 1);
    const box = await cell.boundingBox();

    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(MIN_HIT_SIZE_PX);

    // マスの角（枠線の上）をクリックしても塗れる
    await cell.click({ position: { x: 0.5, y: 0.5 } });
    await expect(cell).toHaveAttribute('aria-pressed', 'true');

    const ground = await page.locator('#main-content > *').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(ground).toBe(SHIKKOKU_RGB);
  });
});

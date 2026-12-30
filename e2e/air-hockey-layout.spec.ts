/**
 * Air Hockey 試合画面の配置
 *
 * 盤がつぶれないこと、画面からはみ出さないこと、左上のホームボタンが相手の名前を隠さないことを確かめる。
 */
import { test, expect, type Page } from '@playwright/test';

const VIEWPORTS = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
  { width: 1366, height: 680 },
] as const;

/** 初めから選ばれている相手（ケンジ）と、フリー対戦を始める */
async function startFreeBattle(page: Page): Promise<void> {
  await page.goto('/air-hockey?e2e=1');
  await page.getByTestId('btn-free-battle').click();
  await page.getByTestId('btn-free-battle-confirm').click();
  await expect(page.getByTestId('air-hockey-canvas')).toBeVisible({ timeout: 10_000 });
}

for (const viewport of VIEWPORTS) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    // 動きを減らす設定にして、画面の揺れで位置がずれないようにする
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } });

    test('盤は 1:2 の比のまま画面に収まり、相手の名前がホームボタンに隠れない', async ({ page }) => {
      await startFreeBattle(page);

      const board = (await page.getByTestId('air-hockey-canvas').boundingBox())!;
      expect(Math.abs(board.height / board.width - 2)).toBeLessThan(0.02);
      expect(board.y + board.height).toBeLessThanOrEqual(viewport.height);
      expect(board.x).toBeGreaterThanOrEqual(0);

      const name = page.getByText('ケンジ: 0');
      const nameBox = (await name.boundingBox())!;
      const home = (await page.getByRole('button', { name: 'ホームに戻る' }).boundingBox())!;
      const isApart = nameBox.x >= home.x + home.width || nameBox.y >= home.y + home.height;
      expect(isApart).toBe(true);
      // 名前と得点が折り返さず、盤の上に1行で並ぶ
      const score = (await page.getByText('YOU: 0').boundingBox())!;
      expect(Math.abs(score.y - nameBox.y)).toBeLessThan(2);
      expect(nameBox.height).toBeLessThan(45);
      expect(score.x + score.width).toBeLessThanOrEqual(viewport.width);
    });
  });
}

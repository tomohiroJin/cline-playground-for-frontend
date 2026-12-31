/**
 * 百鬼うつし・暁 E2E: 得点の理由、見つかった理由、刻ごとの差（番号 20261225。スマホ幅と PC 幅）
 */
import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const GAME_URL = '/hyakki-akatsuki?e2e=1&seed=20261225';

const KEYS: Readonly<Record<string, string>> = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };

const play = async (page: Page, sequence: string): Promise<void> => {
  for (const symbol of sequence) {
    await (symbol === '・' ? page.getByRole('button', { name: 'どっこいしょ' }).click() : page.keyboard.press(KEYS[symbol]));
  }
};

const boxOf = async (locator: Locator): Promise<{ left: number; top: number; right: number; bottom: number }> => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('画面に無い');
  return { left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height };
};

test.describe('百鬼うつし・暁 - 理由を見せる', () => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 900 },
  ]) {
    test.describe(`${viewport.width}×${viewport.height}`, () => {
      test.use({ viewport });

      test('見覚えた手で点の理由が童のそばに出て、次に動けるマスを隠さず、次の手で消える', async ({ page }) => {
        await page.goto(GAME_URL);
        await page.getByRole('button', { name: '辻へ出る' }).click();
        const label = page.getByTestId('score-gain');

        // 4手目に傘、5手目に目を見覚える
        await play(page, '↓↓→↑');
        await expect(label).toHaveText('新しい形 +100');
        await expect(page.getByTestId('streak')).toHaveCount(0);
        await play(page, '・');
        await expect(label).toHaveText('新しい形 +1002手つづけて +20');
        await expect(page.getByTestId('streak')).toHaveText('2手つづけて');

        // 童は (4,4)。童のマスと、上下左右のマスには重ならない
        const labelBox = await boxOf(label);
        for (const [x, y] of [[4, 4], [4, 3], [4, 5], [3, 4], [5, 4]]) {
          const cell = await boxOf(page.locator(`[data-x="${x}"][data-y="${y}"]`));
          const isApart =
            labelBox.right <= cell.left || cell.right <= labelBox.left || labelBox.bottom <= cell.top || cell.bottom <= labelBox.top;
          expect(isApart, `(${x},${y}) に重ならない`).toBe(true);
        }

        await play(page, '・');
        await expect(label).toHaveCount(0);
        await expect(page.getByTestId('streak')).toHaveCount(0);
      });

      test('見つかると、見つけた妖怪の危険範囲が残って自分のマスを含み、刻ごとの差に印が付く', async ({ page }) => {
        await page.goto(GAME_URL);
        await page.getByRole('button', { name: '辻へ出る' }).click();

        await play(page, '・・・');

        await expect(page.getByTestId('caught-line')).toHaveAttribute('data-caught-by', 'oni');
        await expect(page.locator('[data-danger="found"]')).toHaveCount(9);
        await expect(page.locator('[data-danger="found"] [data-piece="player"]')).toHaveCount(1);
        await expect(page.locator('[data-danger="next"]')).toHaveCount(0);

        // 最善の手順の、刻ごとの得点の合計は、今夜の最善点になる
        const best = page.locator('[data-hour-score] [data-owner="best"]');
        await expect(best).toHaveCount(4, { timeout: 30_000 });
        const scores = (await best.allTextContents()).map(Number);
        expect(scores.reduce((total, score) => total + score, 0)).toBe(2310);
        await expect(page.locator('[data-hour-score] [data-owner="mine"]')).toHaveText(['0', '―', '―', '―']);
        await expect(page.locator('[data-widest="true"]')).toHaveAttribute('data-hour-score', 'boar');
        // 結果を見たまま、続けて遊べる
        await expect(page.getByRole('button', { name: 'もう一度', exact: true })).toBeInViewport({ ratio: 1 });
      });
    });
  }
});

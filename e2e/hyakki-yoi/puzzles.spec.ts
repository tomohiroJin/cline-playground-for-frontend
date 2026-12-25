/**
 * 百鬼うつし・宵 の E2E
 *
 * 10×10 の3問を順に解く進行、×印の3つの置き方、「矛盾を見る」、スマホ幅での盤面の大きさを確かめる。
 * 答えの絵は domain の問題データ（画像を含まない純粋な TypeScript）から読む。
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { PUZZLES } from '../../src/features/hyakki-yoi/domain/puzzles';

/** 当たり判定の下限（CSS px）。decisions.md による */
const MIN_HIT_SIZE_PX = 24;
/** 地の色（漆黒 #0d0015） */
const SHIKKOKU_RGB = 'rgb(13, 0, 21)';
/** スマホの幅（design.md「幅390px前後」） */
const PHONE_VIEWPORT = { width: 390, height: 844 };

const cellAt = (page: Page, row: number, col: number): Locator =>
  page.locator(`button[data-row="${row}"][data-col="${col}"]`);

const openGame = async (page: Page) => {
  await page.goto('/hyakki-yoi');
  // 遊ぶ前の注意書きを閉じる
  await page.getByRole('dialog', { name: 'ゲーム注意事項' }).getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('button[data-row]')).toHaveCount(100);
};

/** いま表示している盤面に、収録 index 番の答えを塗る */
const fillSolution = async (page: Page, index: number) => {
  const solution = PUZZLES[index]?.solution ?? [];
  for (const [row, cells] of solution.entries()) {
    for (const [col, filled] of cells.entries()) {
      if (filled) await cellAt(page, row + 1, col + 1).click();
    }
  }
};

test.describe('百鬼うつし・宵 3問を順に解く', () => {
  test('前の問題を解くと次が開き、完成するたびに名前が出る', async ({ page }) => {
    await openGame(page);
    const status = page.getByRole('status');

    // はじめは完成しておらず、2問目は選べない
    await expect(status).toHaveText('');
    await expect(page.getByRole('button', { name: '第2問（まだ開いていない）' })).toBeDisabled();

    // 1問目
    await fillSolution(page, 0);
    await expect(status).toHaveText('完成 ― 青鬼');
    await page.getByRole('button', { name: '次の問題へ' }).click();

    // 2問目
    await expect(status).toHaveText('');
    await fillSolution(page, 1);
    await expect(status).toHaveText('完成 ― 鬼火');
    await page.getByRole('button', { name: '次の問題へ' }).click();

    // 3問目
    await fillSolution(page, 2);
    await expect(status).toHaveText('完成 ― 唐傘');
    await expect(page.getByRole('button', { name: '次の問題へ' })).toHaveCount(0);

    // 解いた問題へ戻ると、完成の表示のまま見られる
    await page.getByRole('button', { name: '第1問（完成）' }).click();
    await expect(status).toHaveText('完成 ― 青鬼');
  });
});

test.describe('百鬼うつし・宵 ×印', () => {
  test('「×」への切り替え・右クリック・X キーのどれでも×を置ける', async ({ page }) => {
    await openGame(page);

    // 切り替えボタン
    await page.getByRole('button', { name: '×', exact: true }).click();
    await cellAt(page, 1, 1).click();
    await expect(cellAt(page, 1, 1)).toHaveAttribute('data-mark', 'crossed');

    // 「塗」に戻すと、クリックは塗りになる
    await page.getByRole('button', { name: '塗', exact: true }).click();
    await cellAt(page, 1, 2).click();
    await expect(cellAt(page, 1, 2)).toHaveAttribute('data-mark', 'filled');

    // 右クリック（「塗」のままでも×）
    await cellAt(page, 2, 1).click({ button: 'right' });
    await expect(cellAt(page, 2, 1)).toHaveAttribute('data-mark', 'crossed');

    // X キー
    await cellAt(page, 3, 1).focus();
    await page.keyboard.press('x');
    await expect(cellAt(page, 3, 1)).toHaveAttribute('data-mark', 'crossed');

    // 同じ印をもう一度置くと消える
    await cellAt(page, 3, 1).click({ button: 'right' });
    await expect(cellAt(page, 3, 1)).toHaveAttribute('data-mark', 'blank');
  });
});

test.describe('百鬼うつし・宵 矛盾を見る', () => {
  test('押したときだけ、数字と両立しない行に印が付き、置き直すと消える', async ({ page }) => {
    await openGame(page);
    const contradictedRow = page.getByRole('rowheader', { name: '1行目の数字 1（矛盾）' });

    // 1問目の1行目の数字は 1。2マス離して塗っても、押すまでは何も示さない
    await cellAt(page, 1, 1).click();
    await cellAt(page, 1, 3).click();
    await expect(contradictedRow).toHaveCount(0);

    await page.getByRole('button', { name: '矛盾を見る' }).click();
    await expect(contradictedRow).toBeVisible();
    await expect(page.getByText('数字と矛盾する行・列が 1 本あります')).toBeVisible();

    // 置き直すと表示は消える
    await cellAt(page, 1, 1).click();
    await expect(contradictedRow).toHaveCount(0);
  });
});

test.describe('百鬼うつし・宵 スマホ幅の盤面', () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true });

  test('マスは 24px 以上で、角をタップしても塗れる。横にはみ出さず、地は漆黒', async ({ page }) => {
    await openGame(page);

    // どのマスも 24px 以上
    const sizes = await page
      .locator('button[data-row]')
      .evaluateAll((cells) => cells.map((cell) => Math.min(cell.clientWidth, cell.clientHeight)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(MIN_HIT_SIZE_PX);

    // マスの角（罫線の上）をタップしても塗れる
    await cellAt(page, 10, 10).tap({ position: { x: 0.5, y: 0.5 } });
    await expect(cellAt(page, 10, 10)).toHaveAttribute('data-mark', 'filled');

    // 盤面が画面の幅に収まる
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    const ground = await page.locator('#main-content > *').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(ground).toBe(SHIKKOKU_RGB);
  });
});

/**
 * 盤面が画面に収まることの E2E テスト
 *
 * スマートフォンの縦・横と PC の幅で、全ピースが画面内にあり、左端の列のピースをタップで動かせることを検証する。
 */
import { test, expect, type Page } from '@playwright/test';
import { PuzzlePage } from './helpers/puzzle-page';

const DIVISION = 4;

test.use({ hasTouch: true });

/** 画面の中での盤面の位置と大きさを読む */
const readBoard = async (page: Page) => {
  const box = await page.getByTitle('ボードグリッド').boundingBox();
  if (!box) throw new Error('ボードが見つかりません');
  return box;
};

/** 空白のマス。完成図を持たないピースの位置から求める */
const findEmptyCell = (page: Page) =>
  page.getByTitle('ボードグリッド').evaluate((grid, division) => {
    const board = grid.getBoundingClientRect();
    const empty = [...(grid.parentElement?.children ?? [])].find(
      el => el !== grid && el.childElementCount === 0
    );
    if (!empty) throw new Error('空白が見つかりません');
    const cell = empty.getBoundingClientRect();
    return {
      row: Math.round((cell.top - board.top) / (board.height / division)),
      col: Math.round((cell.left - board.left) / (board.width / division)),
    };
  }, DIVISION);

for (const viewport of [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
]) {
  test(`${viewport.width}x${viewport.height} で盤面が収まり、左端の列のピースを動かせる`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const puzzlePage = new PuzzlePage(page);
    await puzzlePage.navigate();
    await puzzlePage.activateDebugMode();
    // 盤面の上に条件の案内が出て、いちばん場所が狭い遊び方で確かめる
    await page.getByRole('button', { name: '鑑定チャレンジ' }).click();
    await puzzlePage.selectFirstImage();
    await puzzlePage.selectDifficulty(DIVISION);
    await puzzlePage.clickStartPuzzle();

    // スクロールしなくても、盤面全体が画面の中にある
    const box = await readBoard(page);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    // 横にはみ出す要素もない
    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth).toBeLessThanOrEqual(viewport.width);

    const tap = (row: number, col: number) =>
      page.touchscreen.tap(
        box.x + ((col + 0.5) * box.width) / DIVISION,
        box.y + ((row + 0.5) * box.height) / DIVISION
      );
    const expectEmptyAt = (row: number, col: number) =>
      expect.poll(() => findEmptyCell(page)).toEqual({ row, col });

    // 空白を左端まで運ぶ。最後の1手は、左端の列のピースを右へ動かしている
    const { row, col: startCol } = await findEmptyCell(page);
    let col = startCol;
    if (col === 0) {
      await tap(row, ++col);
      await expectEmptyAt(row, col);
    }
    while (col > 0) {
      await tap(row, --col);
      await expectEmptyAt(row, col);
    }

    // 左端の列の中でも、上下に動かせる
    const nextRow = row === 0 ? 1 : row - 1;
    await tap(nextRow, 0);
    await expectEmptyAt(nextRow, 0);

    // 完成後の「もう一度」が、縮んだ盤面からはみ出して隠れていない
    await puzzlePage.completePuzzleForDebug();
    await puzzlePage.skipReveal();
    const retry = page.getByRole('button', { name: 'もう一度' });
    await retry.scrollIntoViewIfNeeded();
    const retryBox = await retry.boundingBox();
    const screenBox = await page.getByTestId('result-screen').boundingBox();
    if (!retryBox || !screenBox) throw new Error('結果画面が見つかりません');
    expect(retryBox.y + retryBox.height).toBeLessThanOrEqual(screenBox.y + screenBox.height);
    expect(await page.getByTestId('result-screen').evaluate(el => el.scrollTop)).toBe(0);
  });
}

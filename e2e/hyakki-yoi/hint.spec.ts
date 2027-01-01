/**
 * 百鬼うつし・宵: 手がかり。
 * 1回目は行か列だけ、2回目はマスも示すこと、写しちがいのある盤では場所を言わないこと、スマホで盤が動かないことを確かめる。
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { PUZZLES } from '../../src/features/hyakki-yoi/domain/puzzles';

const PHONES = [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
] as const;

const cellAt = (page: Page, row: number, col: number): Locator => page.locator(`button[data-row="${row}"][data-col="${col}"]`);

/** ほかの問題をすべて写し終えた状態で、1問を開く。rows を渡すと、その盤から始める */
const openPuzzle = async (page: Page, id: string, rows?: ReadonlyArray<string>) => {
  await page.route(/fonts\.googleapis\.com\/css2\?family=Shippori/, (route) => route.abort());
  const puzzles = Object.fromEntries(
    PUZZLES.filter((puzzle) => puzzle.id !== id || rows !== undefined).map((puzzle) => [
      puzzle.id,
      {
        board: puzzle.id === id ? rows : puzzle.solution.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join('')),
        missCount: 0,
        edition: 2,
      },
    ]),
  );
  await page.goto('/hyakki-yoi?e2e=1');
  await page.evaluate(
    (saved) => localStorage.setItem('hyakki-yoi:v1', saved),
    JSON.stringify({ progress: { introSeen: true, endingSeen: true, puzzles, solveOrder: 2 } }),
  );
  await page.reload();
  const index = PUZZLES.findIndex((puzzle) => puzzle.id === id);
  await page.locator('ol[aria-label="絵巻"] > li').nth(index).getByRole('button').click();
  await expect(cellAt(page, 1, 1)).toBeVisible();
};

const ask = (page: Page) => page.getByRole('button', { name: '手がかり' }).click();

test.describe('百鬼うつし・宵 手がかり', () => {
  for (const viewport of PHONES) {
    test(`幅 ${viewport.width}px の15×15で、線、マスの順に示す。盤は動かず、ボタンは2段に収まる。示されたマスを塗ると消える`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openPuzzle(page, 'nue');
      const solution = PUZZLES.find(({ id }) => id === 'nue')?.solution ?? [];
      const before = await cellAt(page, 1, 1).boundingBox();
      // ボタンの段が増えて、盤が下がっていない
      expect(before?.y ?? Infinity).toBeLessThanOrEqual(433);

      await ask(page);
      await expect(page.getByText(/^次に進むのは\d+[行列]目。もう一度でマスも示す。$/)).toBeInViewport({ ratio: 1 });
      await expect(page.locator('[data-hint-line]')).toHaveCount(1);
      await expect(page.locator('[data-hint-cell]')).toHaveCount(0);
      expect(await cellAt(page, 1, 1).boundingBox()).toEqual(before);

      await ask(page);
      const ring = page.locator('[data-hint-cell]');
      await expect(ring).toHaveCount(1);
      const [row = 0, col = 0] = ((await ring.getAttribute('data-hint-cell')) ?? '').split('-').map(Number);
      expect(solution[row - 1]?.[col - 1]).toBe(true);
      await expect(page.getByText(`${row}行${col}列は、塗るマス。`)).toBeVisible();
      await expect(cellAt(page, row, col)).toHaveAttribute('data-mark', 'blank');
      expect(await cellAt(page, 1, 1).boundingBox()).toEqual(before);

      await cellAt(page, row, col).click();
      await expect(cellAt(page, row, col)).toHaveAttribute('data-mark', 'filled');
      await expect(page.locator('[data-hint-line], [data-hint-cell]')).toHaveCount(0);
    });
  }

  test('写しちがいのある盤では、あることだけを伝えて、線もマスも示さない。盤は動かない', async ({ page }) => {
    await page.setViewportSize(PHONES[1]);
    const solution = PUZZLES.find(({ id }) => id === 'nue')?.solution ?? [];
    // 上から4割を正しく塗り、塗らないマスを1つだけ塗る
    const rows = solution.map((cells, row) => cells.map((filled) => (filled && row < 6 ? '#' : '.')).join(''));
    const wrong = solution[14]?.indexOf(false) ?? 0;
    rows[14] = [...(rows[14] ?? '')].map((mark, col) => (col === wrong ? '#' : mark)).join('');
    await openPuzzle(page, 'nue', rows);
    const before = await cellAt(page, 1, 1).boundingBox();

    for (let count = 0; count < 2; count += 1) {
      await ask(page);
      await expect(page.getByText(/^写しちがいがある。/)).toBeVisible();
      await expect(page.locator('[data-hint-line], [data-hint-cell]')).toHaveCount(0);
    }
    expect(await cellAt(page, 1, 1).boundingBox()).toEqual(before);
  });
});

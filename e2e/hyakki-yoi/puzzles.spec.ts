/**
 * 百鬼うつし・宵 の E2E
 *
 * 10×10 の3問を順に解く進行、×印の3つの置き方、「矛盾を見る」、見立てと朱印とプレイログ、
 * なぞり入力（マウスとタッチ）と元に戻す／やり直し、スマホ幅での盤面の大きさを確かめる。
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

const openGame = async (page: Page, path = '/hyakki-yoi') => {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: /百鬼うつし・宵/ }).or(page.getByRole('dialog'))).toBeVisible();
  // 遊ぶ前の注意書きは、初めて開いたときだけ出る。出ていれば閉じる
  const notice = page.getByRole('dialog', { name: 'ゲーム注意事項' });
  if (await notice.isVisible()) await notice.getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('button[data-row]')).toHaveCount(100);
};

/** 収録 index 番の答えの、塗るべきマス（1始まり） */
const listSolutionCells = (index: number): ReadonlyArray<readonly [number, number]> =>
  (PUZZLES[index]?.solution ?? []).flatMap((cells, row) =>
    cells.flatMap((filled, col) => (filled ? [[row + 1, col + 1] as const] : [])),
  );

/** いま表示している盤面に、収録 index 番の答えを、先頭から ratio の割合まで塗る（塗り済みのマスは飛ばす） */
const fillSolution = async (page: Page, index: number, ratio = 1) => {
  const cells = listSolutionCells(index);
  for (const [row, col] of cells.slice(0, Math.ceil(cells.length * ratio))) {
    const cell = cellAt(page, row, col);
    if ((await cell.getAttribute('data-mark')) !== 'filled') await cell.click();
  }
};

const guess = async (page: Page, name: string) => {
  await page.getByRole('combobox', { name: '見立て' }).selectOption({ label: name });
  await page.getByRole('button', { name: '見立てる' }).click();
};

const centerOf = async (cell: Locator) => {
  const box = await cell.boundingBox();
  if (box === null) throw new Error('マスが画面に無い');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const marksOf = (page: Page, cells: ReadonlyArray<readonly [number, number]>) =>
  Promise.all(cells.map(([row, col]) => cellAt(page, row, col).getAttribute('data-mark')));

test.describe('百鬼うつし・宵 3問を順に解く', () => {
  test('前の問題を解くと次が開き、完成するたびに名前が出る', async ({ page }) => {
    await openGame(page);
    const status = page.getByRole('status');

    // はじめは完成しておらず、2問目は選べない
    await expect(status).toHaveText('');
    await expect(page.getByRole('button', { name: '第2問（まだ開いていない）' })).toBeDisabled();

    // 1問目
    await fillSolution(page, 0);
    await expect(status).toContainText('完成 ― 青鬼');
    await page.getByRole('button', { name: '次の問題へ' }).click();

    // 2問目
    await expect(status).toHaveText('');
    await fillSolution(page, 1);
    await expect(status).toContainText('完成 ― 鬼火');
    await page.getByRole('button', { name: '次の問題へ' }).click();

    // 3問目
    await fillSolution(page, 2);
    await expect(status).toContainText('完成 ― 唐傘');
    await expect(page.getByRole('button', { name: '次の問題へ' })).toHaveCount(0);

    // 解いた問題へ戻ると、完成の表示のまま見られる
    await page.getByRole('button', { name: '第1問（完成）' }).click();
    await expect(status).toContainText('完成 ― 青鬼');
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

test.describe('百鬼うつし・宵 見立てと朱印', () => {
  test('謎かけを見て途中で見立て、写し終えると朱印が出る。見立て時の塗り進み具合がログに残る', async ({ page }) => {
    await openGame(page);
    await expect(page.getByText('謎かけ「先に立つ青」')).toBeVisible();

    // 六割ほど塗ったところで、まず外す（罰はなく、続けられる）
    await fillSolution(page, 0, 0.6);
    await guess(page, '鵺');
    await expect(page.getByText('見立て違い')).toBeVisible();

    // 次に当てる。もう見立てられなくなる
    await guess(page, '青鬼');
    await expect(page.getByText('見立てどおり')).toBeVisible();
    await expect(page.getByRole('combobox', { name: '見立て' })).toBeDisabled();

    // 写し終えると、名前と朱印（一度外したので墨）が出る
    await fillSolution(page, 0);
    await expect(page.getByRole('status')).toHaveText('完成 ― 青鬼朱印：墨');

    // 2問目は外さずに、半分より前に当てる → 金朱
    await page.getByRole('button', { name: '次の問題へ' }).click();
    await expect(page.getByText('謎かけ「誰も持たない灯」')).toBeVisible();
    await fillSolution(page, 1, 0.4);
    await guess(page, '鬼火');
    await fillSolution(page, 1);
    await expect(page.getByRole('status')).toHaveText('完成 ― 鬼火朱印：金朱');

    // 見立てのたびに、塗り進み具合が保存キー hyakki-yoi:v1 に残る
    const log = await page.evaluate(() => JSON.parse(localStorage.getItem('hyakki-yoi:v1') ?? '{}').playLog.mitate);
    expect(
      log.map((entry: { puzzleId: string; correct: boolean; progress: number }) => [
        entry.puzzleId,
        entry.correct,
        Math.round(entry.progress * 100),
      ]),
    ).toEqual([
      ['oni', false, 61],
      ['oni', true, 61],
      ['onibi', true, 40],
    ]);

    // 開発用の表示（?dev=1）で、正解時の塗り進み具合の中央値を見られる
    await openGame(page, '/hyakki-yoi?dev=1');
    await expect(page.getByText('正解時の塗り進み具合の中央値: 51%（正解 2 回）')).toBeVisible();
  });
});

test.describe('百鬼うつし・宵 なぞり入力と元に戻す', () => {
  test('マウスでなぞると行にまとめて塗り、元に戻す／やり直しは一筆ごとに効く', async ({ page }) => {
    await openGame(page);
    const from = await centerOf(cellAt(page, 4, 2));
    const next = await centerOf(cellAt(page, 4, 3));
    const offRow = await centerOf(cellAt(page, 5, 6));

    // 横へ動き出したあとは、下の行へずれても同じ行に塗る
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(next.x, next.y);
    await page.mouse.move(offRow.x, offRow.y, { steps: 4 });
    await page.mouse.up();

    const row = [[4, 2], [4, 3], [4, 4], [4, 5], [4, 6], [4, 7], [5, 6]] as const;
    expect(await marksOf(page, row)).toEqual(['filled', 'filled', 'filled', 'filled', 'filled', 'blank', 'blank']);

    // 元に戻すと一筆がまとめて消え、やり直すと戻る
    await page.getByRole('button', { name: '元に戻す' }).click();
    expect(await marksOf(page, row)).toEqual(Array(7).fill('blank'));
    await page.getByRole('button', { name: 'やり直し' }).click();
    expect(await marksOf(page, row)).toEqual(['filled', 'filled', 'filled', 'filled', 'filled', 'blank', 'blank']);

    // 塗ったマスから始めてなぞると、まとめて消す
    const until = await centerOf(cellAt(page, 4, 4));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(until.x, until.y, { steps: 4 });
    await page.mouse.up();
    expect(await marksOf(page, row)).toEqual(['blank', 'blank', 'blank', 'filled', 'filled', 'blank', 'blank']);
  });
});

test.describe('百鬼うつし・宵 スマホ幅のなぞり入力', () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true });

  test('指でなぞると列にまとめて塗れ、なぞっている間に画面がスクロールしない', async ({ page }) => {
    await openGame(page);
    const from = await centerOf(cellAt(page, 2, 3));
    const to = await centerOf(cellAt(page, 6, 3));
    const scrollBefore = await page.evaluate(() => window.scrollY);

    // Playwright の touchscreen はタップだけなので、本物のタッチ操作を CDP で送る
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: ReadonlyArray<{ x: number; y: number }>) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: [...points] });
    await touch('touchStart', [from]);
    for (const step of [1, 2, 3, 4]) {
      await touch('touchMove', [{ x: from.x, y: from.y + ((to.y - from.y) * step) / 4 }]);
    }
    await touch('touchEnd', []);

    expect(await marksOf(page, [[2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3]])).toEqual([
      'filled',
      'filled',
      'filled',
      'filled',
      'filled',
      'blank',
    ]);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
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

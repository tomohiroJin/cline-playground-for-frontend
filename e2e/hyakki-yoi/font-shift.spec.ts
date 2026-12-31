/**
 * 百鬼うつし・宵: 書体が遅れて届いても、盤面と主なボタンの位置が動かないことを確かめる。
 *
 * 書体（Google Fonts の Shippori Mincho）は、ページを開いたあとに届く。届く前は端末の書体で組むので、
 * 行の高さや字の幅が変わると、その下にある盤面が動き、タップが隣のマスに入ってしまう。
 * ここでは外部には取りに行かず、遅らせた応答で代わりのフォント（fixtures/tall-test-font.woff2）を返す。
 * 代わりのフォントは字形が四角だけの自作で、行の高さ（2.0em）と英数字の幅（0.7em）を、実物より大きくしてある。
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { test, expect, type Page } from '@playwright/test';
import { PUZZLES } from '../../src/features/hyakki-yoi/domain/puzzles';
import { SOLVE_ORDER } from '../../src/features/hyakki-yoi/domain/solve-order';

const TEST_FONT = readFileSync(join(__dirname, 'fixtures', 'tall-test-font.woff2'));
const TEST_FONT_URL = 'https://fonts.gstatic.com/hyakki-test/tall-test-font.woff2';
const TEST_FONT_CSS = `@font-face { font-family: 'Shippori Mincho'; font-weight: 400 700; font-display: swap; src: url(${TEST_FONT_URL}) format('woff2'); }`;

const PC_VIEWPORT = { width: 1280, height: 800 };
const PHONE_VIEWPORT = { width: 390, height: 844 };

/** 位置のずれとして許す大きさ（CSS px）。小数の丸めの分だけ */
const TOLERANCE_PX = 0.01;

type Rect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
type Layout = Readonly<Record<string, Rect>>;

/** 解いた状態の保存を作る。ids に挙げた問題だけ解いたことにする */
const buildProgress = (ids: ReadonlyArray<string>): string =>
  JSON.stringify({
    progress: {
      introSeen: true,
      autoCross: true,
      puzzles: Object.fromEntries(
        PUZZLES.filter((puzzle) => ids.includes(puzzle.id)).map((puzzle) => [
          puzzle.id,
          { board: puzzle.solution.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join('')), missCount: 0 },
        ]),
      ),
    },
  });

/** 解く順番で、その問題より前にある問題 */
const listBefore = (id: string): ReadonlyArray<string> => SOLVE_ORDER.slice(0, SOLVE_ORDER.indexOf(id));

/**
 * 書体の応答を止めたまま開く。返り値の関数を呼ぶと、代わりのフォントが届く。
 * 届いて画面に使われるまで待ってから戻る。
 */
const openWithDelayedFont = async (page: Page, saved: string): Promise<() => Promise<void>> => {
  const gate: { release: () => void } = { release: () => undefined };
  const released = new Promise<void>((resolve) => {
    gate.release = resolve;
  });
  await page.route(/fonts\.googleapis\.com\/css2\?family=Shippori/, async (route) => {
    await released;
    await route.fulfill({ contentType: 'text/css', body: TEST_FONT_CSS });
  });
  await page.route(TEST_FONT_URL, (route) => route.fulfill({ contentType: 'font/woff2', body: TEST_FONT }));

  await page.goto('/hyakki-yoi');
  await page.evaluate((value) => localStorage.setItem('hyakki-yoi:v1', value), saved);
  await page.reload();
  const notice = page.getByRole('dialog', { name: 'ゲーム注意事項' });
  const title = page.getByRole('heading', { level: 1 });
  await expect(notice.or(title).first()).toBeVisible();
  if (await notice.isVisible()) await notice.getByRole('button', { name: 'OK' }).click();

  return async () => {
    gate.release();
    await page.waitForFunction(() =>
      [...document.fonts].some((face) => face.family.includes('Shippori Mincho') && face.status === 'loaded'),
    );
    // 届いた書体で組み直されるのを待つ
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  };
};

/** 盤面のマス・数字の枠・主なボタンの位置と大きさ */
const measureBoard = (page: Page): Promise<Layout> =>
  page.evaluate(() => {
    const toRect = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    const cells = [...document.querySelectorAll('button[data-row]')].map(
      (cell) => [`マス ${cell.getAttribute('data-row')}-${cell.getAttribute('data-col')}`, toRect(cell)] as const,
    );
    const headers = [...document.querySelectorAll('#main-content th[scope]')].map(
      (header, index) => [`数字の枠 ${index}`, toRect(header)] as const,
    );
    const buttons = [...document.querySelectorAll('#main-content button:not([data-row])')]
      .filter((button) => button.getClientRects().length > 0)
      .map((button) => [`ボタン「${button.textContent?.trim()}」`, toRect(button)] as const);
    return Object.fromEntries([...cells, ...headers, ...buttons]);
  });

/** 絵巻の枠と、その下のボタンの位置と大きさ */
const measureScroll = (page: Page): Promise<Layout> =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('#main-content button')].map((button, index) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return [`${index}: ${button.getAttribute('aria-label') ?? button.textContent?.trim()}`, { x, y, width, height }];
      }),
    ),
  );

/** 失敗したときに挙げる要素の数の上限（マスは多いので、先頭だけ見せる） */
const MAX_REPORTED = 12;

/** 動いた要素を「名前: 横のずれ, 縦のずれ, 幅の差, 高さの差」で挙げる。空なら、どれも動いていない */
const listMoved = (before: Layout, after: Layout): ReadonlyArray<string> => {
  const moved = listAllMoved(before, after);
  const cells = moved.filter((line) => line.startsWith('マス'));
  const others = moved.filter((line) => !line.startsWith('マス'));
  return [...cells.slice(0, 2), ...(cells.length > 2 ? [`…マスは全部で ${cells.length} 個`] : []), ...others.slice(0, MAX_REPORTED)];
};

const listAllMoved = (before: Layout, after: Layout): ReadonlyArray<string> =>
  Object.keys(before).flatMap((name) => {
    const [from, to] = [before[name], after[name]];
    if (from === undefined || to === undefined) return [`${name}: 無くなった`];
    const deltas = [to.x - from.x, to.y - from.y, to.width - from.width, to.height - from.height];
    return deltas.some((delta) => Math.abs(delta) > TOLERANCE_PX) ? [`${name}: ${deltas.map((delta) => delta.toFixed(2)).join(', ')}`] : [];
  });

/** 届く前の書体では組まれていなかったことを確かめるため、題名の幅を測る（代わりのフォントは字の幅が違う） */
const measureTitleWidth = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('h1') ?? document.body);
    return range.getBoundingClientRect().width;
  });

const CASES = [
  { name: 'パソコン幅・10×10', viewport: PC_VIEWPORT, puzzleId: 'oni', cells: 100 },
  { name: 'パソコン幅・15×15', viewport: PC_VIEWPORT, puzzleId: 'nue', cells: 225 },
  { name: 'スマホ幅・10×10', viewport: PHONE_VIEWPORT, puzzleId: 'oni', cells: 100 },
  { name: 'スマホ幅・15×15', viewport: PHONE_VIEWPORT, puzzleId: 'nue', cells: 225 },
  // 行の数字が5個ある盤。枠に余りがいちばん無い
  { name: 'スマホ幅・15×15（数字5個の行）', viewport: PHONE_VIEWPORT, puzzleId: 'tengu', cells: 225 },
];

for (const { name, viewport, puzzleId, cells } of CASES) {
  test.describe(`百鬼うつし・宵 書体が遅れて届いたとき（${name}）`, () => {
    test.use({ viewport, hasTouch: viewport === PHONE_VIEWPORT });

    test('盤面のマス・数字の枠・ボタンの位置が、届く前後で変わらない', async ({ page }) => {
      const deliverFont = await openWithDelayedFont(page, buildProgress(listBefore(puzzleId)));
      const yokai = PUZZLES.findIndex((puzzle) => puzzle.id === puzzleId);
      await page.locator('ol[aria-label="絵巻"] > li').nth(yokai).getByRole('button').click();
      await expect(page.locator('button[data-row]')).toHaveCount(cells);
      const titleWidth = await measureTitleWidth(page);
      const before = await measureBoard(page);

      await deliverFont();

      // 届いた書体で組み直されている（題名の字の幅が変わる）
      expect(Math.abs((await measureTitleWidth(page)) - titleWidth)).toBeGreaterThan(1);
      expect(listMoved(before, await measureBoard(page))).toEqual([]);
    });
  });
}

test.describe('百鬼うつし・宵 書体が遅れて届いたとき（スマホ幅・タップ）', () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true });

  test('届く前に狙ったマスの角を、届いたあとにタップしても、そのマスに入る', async ({ page }) => {
    const deliverFont = await openWithDelayedFont(page, buildProgress(listBefore('oni')));
    await page.getByRole('button', { name: '一 控え「先を行くもの」を写す' }).click();
    const target = page.locator('button[data-row="10"][data-col="10"]');
    const box = await target.boundingBox();

    await deliverFont();
    await page.touchscreen.tap((box?.x ?? 0) + 0.5, (box?.y ?? 0) + 0.5);

    await expect(target).toHaveAttribute('data-mark', 'filled');
    await expect(page.locator('button[data-mark="filled"]')).toHaveCount(1);
  });

  test('絵巻の枠と「今日の護符の紋」の位置が、届く前後で変わらない', async ({ page }) => {
    const deliverFont = await openWithDelayedFont(page, buildProgress([]));
    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
    const before = await measureScroll(page);

    await deliverFont();

    expect(listMoved(before, await measureScroll(page))).toEqual([]);
  });

  test('護符の紋の盤面の位置が、届く前後で変わらない', async ({ page }) => {
    const deliverFont = await openWithDelayedFont(page, buildProgress([]));
    await page.getByRole('button', { name: /^今日の護符の紋/ }).click();
    await expect(page.locator('button[data-row]')).toHaveCount(100);
    const before = await measureBoard(page);

    await deliverFont();

    expect(listMoved(before, await measureBoard(page))).toEqual([]);
  });
});

for (const { name, viewport, puzzleId, cells } of CASES) {
  test.describe(`百鬼うつし・宵 「矛盾を見る」で「！」が付いたとき（${name}）`, () => {
    test.use({ viewport, hasTouch: viewport === PHONE_VIEWPORT });

    test('盤面のマスとボタンの位置が、「！」が付く前後で変わらない', async ({ page }) => {
      await page.route(/fonts\.googleapis\.com\/css2\?family=Shippori/, (route) => route.abort());
      await page.goto('/hyakki-yoi');
      await page.evaluate((value) => localStorage.setItem('hyakki-yoi:v1', value), buildProgress(listBefore(puzzleId)));
      await page.reload();
      const notice = page.getByRole('dialog', { name: 'ゲーム注意事項' });
      await expect(notice.or(page.getByRole('heading', { level: 1 })).first()).toBeVisible();
      if (await notice.isVisible()) await notice.getByRole('button', { name: 'OK' }).click();
      const yokai = PUZZLES.findIndex((puzzle) => puzzle.id === puzzleId);
      await page.locator('ol[aria-label="絵巻"] > li').nth(yokai).getByRole('button').click();
      await expect(page.locator('button[data-row]')).toHaveCount(cells);

      // 1行目と1列目をすべて塗って、行にも列にも矛盾を作る
      const size = PUZZLES[yokai]?.solution.length ?? 0;
      for (let index = 1; index <= size; index += 1) {
        await page.locator(`button[data-row="1"][data-col="${index}"]`).click();
        if (index > 1) await page.locator(`button[data-row="${index}"][data-col="1"]`).click();
      }
      const before = await measureBoard(page);

      await page.getByRole('button', { name: '矛盾を見る' }).click();
      await expect(page.locator('#main-content th strong[data-shown="true"]').first()).toBeAttached();

      const after = await measureBoard(page);
      const cellsAndButtons = (layout: Layout): Layout =>
        Object.fromEntries(Object.entries(layout).filter(([key]) => !key.startsWith('数字の枠')));
      expect(listMoved(cellsAndButtons(before), cellsAndButtons(after))).toEqual([]);
    });
  });
}

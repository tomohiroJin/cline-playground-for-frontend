/**
 * 百鬼うつし・暁 E2E: 盤の地の絵、歌の手、毎晩の開幕、途中の夜の続き（番号 20261225）
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const GAME_URL = '/hyakki-akatsuki?e2e=1&seed=20261225';
const RECORD_KEY = 'hyakki-akatsuki:v1';
const CLEAR_BOAR = '↓↓→↑・・→→↑↑・↑';
const KEYS: Readonly<Record<string, string>> = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };

const play = async (page: Page, sequence: string): Promise<void> => {
  for (const symbol of sequence) {
    await (symbol === '・' ? page.getByRole('button', { name: 'どっこいしょ' }).click() : page.keyboard.press(KEYS[symbol]));
  }
};
const board = (page: Page): ReturnType<Page['getByRole']> => page.getByRole('group', { name: '辻の盤面' });
const boardTop = (page: Page): Promise<number> => board(page).evaluate((grid) => Math.round(grid.getBoundingClientRect().top + window.scrollY));
const openBoard = async (page: Page): Promise<void> => {
  await page.goto(GAME_URL);
  await page.getByRole('button', { name: '辻へ出る' }).click();
};
const enterRat = async (page: Page): Promise<void> => {
  await play(page, CLEAR_BOAR);
  await page.getByRole('button', { name: '子の刻へ' }).click();
  await page.getByRole('button', { name: '辻へ出る' }).click();
};
const song = (page: Page): ReturnType<Page['getByRole']> => page.getByRole('button', { name: /酔ったふりの歌/ });
const dangerCells = (page: Page): Promise<ReadonlyArray<string>> =>
  page.locator('[data-danger="next"]').evaluateAll((cells) => cells.map((cell) => `${cell.getAttribute('data-x')},${cell.getAttribute('data-y')}`));

for (const viewport of [{ width: 390, height: 844 }, { width: 1366, height: 768 }]) {
  test.describe(`百鬼うつし・暁 - 地の絵と歌と続き ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test('歌を構えても打っても、危険の場所と盤面の位置は変わらず、輪で横スクロールも出ない', async ({ page }) => {
      await openBoard(page);
      await expect(board(page)).toHaveAttribute('data-floor', 'boar');
      await enterRat(page);
      await expect(board(page)).toHaveAttribute('data-floor', 'rat');
      await play(page, '↑');
      const top = await boardTop(page);
      const danger = await dangerCells(page);

      await song(page).click();
      await expect(board(page)).toHaveAttribute('data-calmed', 'true');
      await expect(page.getByTestId('song-chant')).toHaveText('カタシハヤ ― 次の1手だけ、どの危険も効かない。');
      expect(await dangerCells(page)).toEqual(danger);
      expect(await boardTop(page)).toBe(top);

      await play(page, '↓');
      await expect(page.locator('[data-song-ring]')).toHaveCount(1);
      await expect(page.locator('[data-ink-bloom]')).toHaveCount(1);
      await expect(page.getByTestId('song-passage')).toHaveText('酔ったふりで、危険の中を抜けた。');
      await expect(board(page)).not.toHaveAttribute('data-calmed', 'true');
      expect(await boardTop(page)).toBe(top);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    });

    test('途中で読み込み直すと、導入を飛ばして続きから遊べる', async ({ page }) => {
      await openBoard(page);
      await enterRat(page);
      await play(page, '↑');
      await page.reload();

      await expect(page.getByTestId('scene')).toHaveAttribute('data-scene', 'hour-rat');
      // 矢印キーで続きへ入っても、1手にはならない
      await page.keyboard.press('ArrowDown');
      await expect(page.getByRole('status')).toHaveText('残り 13 手');
      await expect(page.getByTestId('score')).toHaveText('410');
      await expect(page.locator('[data-x="3"][data-y="2"] [data-piece="player"]')).toBeVisible();
    });
  });
}

test('百鬼うつし・暁 - 開いた直後、場面が見えた瞬間に押したキーも効く', async ({ page }) => {
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const scene = document.querySelector('[data-testid="scene"]');
      if (!scene) return;
      observer.disconnect();
      document.documentElement.dataset.firstScene = scene.getAttribute('data-scene') ?? '';
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    });
    observer.observe(document, { subtree: true, childList: true });
  });
  await page.goto(GAME_URL);

  const first = await page.waitForFunction(() => document.documentElement.dataset.firstScene).then((handle) => handle.jsonValue());
  await expect(page.locator(`[data-scene="${first}"]`)).toHaveCount(0);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1366, height: 768 }, { width: 1366, height: 680 }, { width: 360, height: 640 }, { width: 320, height: 568 }]) {
  for (const seen of [['kasa'], ['oni', 'hi', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'okami', 'ten', 'nue']]) {
    test(`百鬼うつし・暁 - 開幕の屏風（${seen.length}扇、${viewport.width}×${viewport.height}）は1行の当てを添え、ボタンを画面の外へ出さない`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(([key, fans]) => {
        localStorage.setItem(key as string, JSON.stringify({ seen: fans, highScore: 900, bestNight: { memorized: 9, reach: 11 } }));
      }, [RECORD_KEY, seen] as const);
      await page.goto(GAME_URL);

      const aim = page.getByTestId('opening-aim');
      expect(await aim.evaluate((line) => line.scrollWidth <= line.clientWidth)).toBe(true);
      if (viewport.height >= 640) {
        await expect(page.getByRole('button', { name: '次へ' })).toBeInViewport({ ratio: 1 });
        await expect(page.getByTestId('opening-byobu')).toBeInViewport({ ratio: 1 });
      }
    });
  }
}

test.describe('百鬼うつし・暁 - 初めての夜の案内', () => {
  for (const { name, options, text } of [
    { name: 'マウス', options: {}, text: '札にマウスを乗せると、3手先まで見える' },
    { name: 'タッチ', options: { hasTouch: true, isMobile: true }, text: '札を長押しすると、3手先まで見える' },
  ]) {
    test(`${name}の人に合う言い方だけを出し、どの案内も1行で、盤面を動かさない`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 568 }, ...options });
      const page = await context.newPage();
      await openBoard(page);
      const guide = page.getByTestId('first-night-guide');
      const top = await boardTop(page);
      const isOneLine = (): Promise<boolean> => guide.evaluate((line) => line.scrollWidth <= line.clientWidth);

      await expect(guide).toHaveAttribute('data-guide', 'wait');
      expect(await isOneLine()).toBe(true);
      await play(page, '↓↓→');
      await expect(guide).toHaveAttribute('data-guide', 'near');
      expect(await isOneLine()).toBe(true);
      await play(page, '↑');
      await expect(guide).toHaveAttribute('data-guide', 'look-ahead');
      expect(await guide.innerText()).toBe(text);
      expect(await boardTop(page)).toBe(top);
      await play(page, '・・・');
      await expect(guide).toHaveCount(0);
      expect(await boardTop(page)).toBe(top);
      await context.close();
    });
  }
});

test.describe('百鬼うつし・暁 - 絵と動きが使えないとき', () => {
  test('地の絵を読み込めないときは、絵の無い盤面のまま遊べる', async ({ page }) => {
    // 画像をすべて落とす（1枚だけ欠けた刻の扱いは use-floor-art.test.ts）
    await page.route(/\.webp$/u, (route) => route.abort());
    await openBoard(page);
    await play(page, '↓');

    await expect(page.getByRole('status')).toHaveText('残り 11 手');
    await expect(board(page)).not.toHaveAttribute('data-floor', 'boar');
    const color = await page.locator('[data-x="0"][data-y="6"]').evaluate((cell) => getComputedStyle(cell).backgroundColor);
    expect(color).toBe('rgb(43, 43, 43)');
  });

  test('動きを減らす設定では、墨の輪を広げず、止めて出す', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openBoard(page);
    await enterRat(page);
    await play(page, '↑');
    await song(page).click();
    await play(page, '↓');

    const ring = page.locator('[data-song-ring] svg');
    await expect(ring).toBeVisible();
    expect(await ring.evaluate((svg) => svg.getAnimations().length)).toBe(0);
  });
});

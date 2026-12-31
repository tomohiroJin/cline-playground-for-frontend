/**
 * 百鬼うつし・暁 E2E: 覚えた瞬間の墨絵、駒の動き、近づく案内（番号 20261225。スマホ幅と PC 幅）
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const GAME_URL = '/hyakki-akatsuki?e2e=1&seed=20261225';
const RECORD_KEY = 'hyakki-akatsuki:v1';

const openBoard = async (page: Page): Promise<void> => {
  await page.goto(GAME_URL);
  await page.getByRole('button', { name: '辻へ出る' }).click();
  await expect(page.getByRole('group', { name: '辻の盤面' })).toBeVisible();
};

const playerCell = (page: Page): Promise<string> =>
  page.locator('[data-x]:has([data-piece="player"])').evaluate((cell: HTMLElement) => `${cell.dataset.x},${cell.dataset.y}`);

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`百鬼うつし・暁 - 墨絵と動き ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test('最初の画面に近づく案内があり、見覚えた手の直後、スクロールせずに墨絵が見える', async ({ page }) => {
      await openBoard(page);
      const guide = page.getByTestId('first-night-guide');
      await expect(guide).toBeInViewport({ ratio: 1 });
      const isOneLine = await guide.evaluate((line) => line.scrollWidth <= line.clientWidth);
      expect(isOneLine).toBe(true);

      for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowUp']) await page.keyboard.press(key);

      const ink = page.locator('[data-yokai="kasa"][data-ink="true"] img');
      await expect(ink).toBeInViewport({ ratio: 1 });
      await expect.poll(() => ink.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
      await expect(page.locator('[data-memorized="kasa"] img')).toBeInViewport({ ratio: 0.9 });
      // 1体覚えたら、近づき方の案内は、3手先の見方に替わる
      await expect(guide).toHaveAttribute('data-guide', 'look-ahead');
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });

    test('駒が滑り終わるのを待たずに続けて打っても、手が落ちない', async ({ page }) => {
      await openBoard(page);

      // 1つの処理の中で5回。どの滑りも終わっていない
      await page.evaluate(() =>
        ['ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowDown'].forEach((key) => window.dispatchEvent(new KeyboardEvent('keydown', { key })))
      );
      expect(await playerCell(page)).toBe('1,6');
      await expect(page.getByRole('status')).toHaveText('残り 7 手');

      // 滑り始めた直後に、駒が見えているマス（元のマス）と、その先のマスを続けて押す
      const presses = await page.evaluate(async () => {
        const press = (x: number, y: number): string | undefined => {
          const box = document.querySelector(`[data-x="${x}"][data-y="${y}"]`)?.getBoundingClientRect();
          if (!box) return undefined;
          const target = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          target?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          return target?.closest<HTMLElement>('[data-x]')?.dataset.x;
        };
        const nextFrame = (): Promise<unknown> => new Promise((resolve) => requestAnimationFrame(resolve));
        const first = press(0, 6);
        await nextFrame();
        await nextFrame();
        const running = document.getAnimations().length;
        const second = press(1, 6);
        await nextFrame();
        return { first, second, running };
      });
      expect(presses).toMatchObject({ first: '0', second: '1' });
      expect(presses.running).toBeGreaterThan(0);
      await expect(page.getByRole('status')).toHaveText('残り 5 手');
      expect(await playerCell(page)).toBe('1,6');
    });

    test('見覚えた手で墨絵が大きく出て、押した指を素通しし、次の手ですぐ消える', async ({ page }) => {
      await openBoard(page);
      for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(key);

      const bloom = await page.evaluate(async () => {
        const nextFrame = (): Promise<unknown> => new Promise((resolve) => requestAnimationFrame(resolve));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
        await nextFrame();
        const picture = document.querySelector('[data-ink-bloom="kasa"] img');
        const cell = document.querySelector('[data-x]')?.getBoundingClientRect();
        if (!picture || !cell) return undefined;
        // 大きいまま止まっているところ（0.3秒）で測る
        const [animation] = picture.getAnimations();
        animation.pause();
        animation.currentTime = 300;
        const box = picture.getBoundingClientRect();
        const under = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        const label = document.querySelector('[data-testid="score-gain"]')?.getBoundingClientRect();
        // 扇に着くところ
        animation.currentTime = 899;
        const end = picture.getBoundingClientRect();
        const fan = document.querySelector('[data-memorized="kasa"]')?.getBoundingClientRect();
        const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
        await nextFrame();
        return {
          cells: box.width / cell.width,
          passesThrough: under?.closest('[data-ink-bloom]') === null && under.closest('[data-x]') !== null,
          hasLabel: label !== undefined,
          missX: fan ? Math.abs(end.x + end.width / 2 - (fan.x + fan.width / 2)) : undefined,
          missY: fan ? Math.abs(end.y + end.height / 2 - (fan.y + fan.height / 2)) : undefined,
          overflow,
          isLeft: document.querySelector('[data-ink-bloom="kasa"]') !== null,
        };
      });

      expect(bloom).toMatchObject({ passesThrough: true, hasLabel: true, overflow: 0, isLeft: false });
      expect(bloom?.cells).toBeGreaterThan(2.5);
      expect(bloom?.cells).toBeLessThan(3);
      expect(bloom?.missX).toBeLessThan(5);
      expect(bloom?.missY).toBeLessThan(5);
      await expect(page.getByRole('status')).toHaveText('残り 7 手');
    });

    test('動きを減らす設定では、動かずに絵だけが変わる', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openBoard(page);

      for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(key);
      const running = await page.evaluate(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
        await new Promise((resolve) => requestAnimationFrame(resolve));
        return document.querySelector('[role="group"]')?.getAnimations({ subtree: true }).length;
      });

      expect(running).toBe(0);
      await expect(page.locator('[data-ink-bloom="kasa"]')).toBeHidden();
      await expect(page.locator('[data-yokai="kasa"][data-ink="true"] img')).toBeVisible();
    });
  });
}

test('百鬼うつし・暁 - 前の版の保存から続けられ、夜が終わると自己最高と届く数が足される', async ({ page }) => {
  // 自己最高ができる前の版が、実際に書いた値
  const previous = { seen: ['oni', 'hi', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'okami', 'ten'], highScore: 2310 };
  await page.goto('/hyakki-akatsuki?e2e=1&seed=20261225');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [RECORD_KEY, JSON.stringify(previous)] as const);
  await openBoard(page);
  const stored = (): Promise<unknown> => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), RECORD_KEY);
  expect(await stored()).toEqual(previous);

  // 傘を1体見覚えてから、休み続けて見つかる
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowUp']) await page.keyboard.press(key);
  const wait = page.getByRole('button', { name: 'どっこいしょ' });
  const caught = page.getByTestId('caught-line');
  for (let turn = 0; turn < 60 && !(await caught.isVisible()); turn += 1) {
    const next = page.getByRole('button', { name: /の刻へ$/ });
    if (await next.isVisible()) {
      await next.click();
      await page.keyboard.press('Enter');
    }
    await wait.click();
  }

  await expect(page.getByTestId('next-aim')).toHaveAttribute('data-aim', 'nue');
  await expect.poll(async () => ((await stored()) as { bestNight?: { reach?: number } }).bestNight?.reach, { timeout: 30_000 }).toBe(11);
  expect(await stored()).toMatchObject(previous);
});

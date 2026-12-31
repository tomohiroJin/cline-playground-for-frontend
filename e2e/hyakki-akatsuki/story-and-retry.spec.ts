/**
 * 百鬼うつし・暁 E2E: 物語の場面、屏風、「この刻からもう一度」
 *
 * 番号 20261225（今夜の盤面なら 2026-12-25）で遊ぶ。
 */
import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const RECORD_KEY = 'hyakki-akatsuki:v1';
const DAILY_KEY = 'hyakki-akatsuki:v1:daily';
const TONIGHT_URL = '/hyakki-akatsuki?e2e=1&date=2026-12-25';

/** 亥の刻を 410 点で抜ける手順（傘・目・狐を見覚える） */
const CLEAR_BOAR = '↓↓→↑・・→→↑↑・↑';
const KEYS: Readonly<Record<string, string>> = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };

const play = async (page: Page, sequence: string): Promise<void> => {
  for (const symbol of sequence) {
    await (symbol === '・' ? page.getByRole('button', { name: 'どっこいしょ' }).click() : page.keyboard.press(KEYS[symbol]));
  }
};

/** 見つかるまで待ち続ける */
const waitUntilCaught = async (page: Page): Promise<void> => {
  const wait = page.getByRole('button', { name: 'どっこいしょ' });
  for (let turn = 0; turn < 18 && (await wait.isEnabled()); turn += 1) await wait.click();
  await expect(page.locator('[data-status]')).toHaveAttribute('data-status', 'caught');
};

const saved = (page: Page, key: string): Promise<unknown> => page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? 'null'), key);

/** 絵が読み込めて、絵・文・ボタンが1画面に収まり、文が絵に重ならない */
const expectSceneFits = async (page: Page, id: string): Promise<void> => {
  const scene = page.getByTestId('scene');
  await expect(scene).toHaveAttribute('data-scene', id);
  const picture = scene.getByRole('img');
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  const parts: ReadonlyArray<Locator> = [picture, page.getByTestId('scene-text'), scene.getByRole('button').last()];
  for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 });
  const [pictureBox, textBox] = await Promise.all([picture.boundingBox(), page.getByTestId('scene-text').boundingBox()]);
  expect(textBox?.y).toBeGreaterThanOrEqual((pictureBox?.y ?? 0) + (pictureBox?.height ?? 0));
};

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
  { width: 1366, height: 680 },
]) {
  test.describe(`百鬼うつし・暁 - 物語と遊び直し（${viewport.width}×${viewport.height}）`, () => {
    test.use({ viewport });

    test('場面を送って遊び、見つかった刻からやり直せる。やり直した夜は記録に残らず、覚えた形は屏風に残る', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(TONIGHT_URL);

      // ---- 導入の2場面と、亥の刻の場面 ----
      await expectSceneFits(page, 'intro-byobu');
      await page.keyboard.press('Enter');
      await expectSceneFits(page, 'intro-eri');
      await page.getByRole('button', { name: '次へ' }).click();
      await expectSceneFits(page, 'hour-boar');
      await page.keyboard.press('ArrowDown');
      const status = page.getByRole('status');
      await expect(status).toHaveText('残り 12 手');
      await expect(page.locator('[data-x="3"][data-y="3"] [data-piece="player"]')).toBeVisible();

      // ---- 子の刻の場面を、キーを押しっぱなしにして飛ばしても、1手にならない ----
      await play(page, CLEAR_BOAR);
      await page.getByRole('button', { name: '子の刻へ' }).click();
      await expectSceneFits(page, 'hour-rat');
      await page.keyboard.down('ArrowDown');
      await page.keyboard.down('ArrowDown');
      await page.keyboard.down('ArrowDown');
      await page.keyboard.up('ArrowDown');
      await expect(status).toHaveText('残り 14 手');

      // ---- 見つかる。記録には、この得点が残る ----
      await waitUntilCaught(page);
      await expect(page.getByTestId('score')).toHaveText('410');
      expect(await saved(page, DAILY_KEY)).toEqual({ '2026-12-25': { score: 410, result: 'caught' } });
      const retry = page.getByRole('button', { name: 'この刻からもう一度' });
      await expect(retry).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId('retry-note')).toHaveText('やり直した夜は、暦と最高の記録に残らない。覚えた形は、屏風に残る。');

      // ---- 1回の操作で、子の刻の始めへ。点を重ねても、記録は変わらない ----
      await retry.click();
      await expect(status).toHaveText('残り 14 手');
      await expect(page.locator('[data-status]')).toHaveAttribute('data-hour', 'rat');
      await expect(page.getByTestId('collar')).toHaveText('1');
      await expect(page.getByTestId('song')).toHaveText('1');
      await play(page, '↑');
      await page.getByRole('button', { name: /酔ったふりの歌/ }).click();
      await play(page, '↓→→・');
      await waitUntilCaught(page);
      expect(Number(await page.getByTestId('score').textContent())).toBeGreaterThan(410);
      expect(await saved(page, DAILY_KEY)).toEqual({ '2026-12-25': { score: 410, result: 'caught' } });
      const record = (await saved(page, RECORD_KEY)) as { seen: string[]; highScore: number };
      expect(record.highScore).toBe(410);
      expect(record.seen.length).toBeGreaterThan(3);

      // ---- 夜の終わりの画面から、1回で屏風へ。もどると、続きの画面 ----
      await expect(page.getByTestId('night-byobu')).toContainText(`屏風 ${record.seen.length}／12`);
      await page.getByTestId('night-byobu').click();
      await expect(page.locator('[data-fan][data-seen="true"]')).toHaveCount(record.seen.length);
      await expect(page.getByTestId('byobu').getByRole('list', { name: '右隻' })).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId('byobu').getByRole('list', { name: '左隻' })).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      await page.getByRole('button', { name: 'もどる', exact: true }).click();

      // ---- 三扇に届いた夜の終わりに、絵所の場面。読むと、亥の刻から始まる ----
      await page.getByRole('button', { name: 'もう一度', exact: true }).click();
      await expectSceneFits(page, 'edokoro-3');
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-status]')).toHaveAttribute('data-hour', 'boar');
      await expect(status).toHaveText('残り 12 手');
      await expect(page.getByTestId('retry-note')).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test('屏風は右端が一番目。今までの保存データの人は、絵所の場面を屏風から読める', async ({ page }) => {
      await page.addInitScript((key) => {
        localStorage.setItem(key, JSON.stringify({ seen: ['oni', 'hi', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'okami', 'ten', 'nue'], highScore: 1530 }));
      }, RECORD_KEY);
      await page.goto(TONIGHT_URL);
      await page.getByRole('button', { name: '辻へ出る' }).click();
      await page.getByRole('button', { name: '屏風' }).click();

      // どの絵も読み込める
      const pictures = page.locator('[data-fan] img');
      await expect(pictures).toHaveCount(12);
      await expect
        .poll(() => pictures.evaluateAll((images) => images.every((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0)))
        .toBe(true);
      // 一番目（鬼）が、いちばん右。広い画面では12扇が1列、狭い画面では6扇ずつの2段
      const boxes = await page.locator('[data-fan]').evaluateAll((fans) => fans.map((fan) => fan.getBoundingClientRect()).map(({ left, top }) => ({ left, top })));
      expect(boxes[0].left).toBe(Math.max(...boxes.map(({ left }) => left)));
      expect(new Set(boxes.map(({ top }) => Math.round(top))).size).toBe(viewport.width < 760 ? 2 : 1);

      for (const [name, id] of [['三扇 ちがう', 'edokoro-3'], ['六扇 ほころび', 'edokoro-6'], ['九扇 筆', 'edokoro-9'], ['十二扇 控え', 'edokoro-12']]) {
        await page.getByRole('button', { name }).click();
        await expectSceneFits(page, id);
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('byobu')).toBeVisible();
      }
    });
  });
}

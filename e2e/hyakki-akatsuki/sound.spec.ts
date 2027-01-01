/**
 * 百鬼うつし・暁 E2E: 音の入・切と、鳴らしてよいとき（本物の AudioContext で、開く・止まる・閉じるを確かめる）
 * 音の大きさと長さは sound-render.spec.ts。
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const GAME_URL = '/hyakki-akatsuki?e2e=1&seed=20261225';
const SOUND_KEY = 'hyakki-akatsuki:v1:sound';

declare global {
  interface Window {
    openedAudio?: AudioContext[];
  }
}

/** ページが作った AudioContext を控える。ページを開く前に呼ぶ */
const trackAudio = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    const opened: AudioContext[] = [];
    window.openedAudio = opened;
    window.AudioContext = new Proxy(window.AudioContext, {
      construct: (target, args: [AudioContextOptions?]) => {
        const context = new target(...args);
        opened.push(context);
        return context;
      },
    });
  });
};

const audioStates = (page: Page): Promise<ReadonlyArray<string>> =>
  page.evaluate(() => (window.openedAudio ?? []).map(({ state }) => state));

const soundSwitch = (page: Page) => page.getByRole('switch', { name: '音' });
const board = (page: Page) => page.getByRole('group', { name: '辻の盤面' });

const setVisibility = (page: Page, state: DocumentVisibilityState): Promise<void> =>
  page.evaluate((next) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);

test.describe('百鬼うつし・暁 - 音', () => {
  test.beforeEach(({ page }) => trackAudio(page));

  test('最初の操作から鳴り始め、別のタブで止まり、切ると閉じて保存され、ホームへ戻ると残らない', async ({ page }) => {
    await page.goto(GAME_URL);
    await expect(soundSwitch(page)).toHaveText('音 入');
    expect(await audioStates(page)).toEqual([]);

    await page.getByRole('button', { name: '辻へ出る' }).click();
    await expect.poll(() => audioStates(page)).toEqual(['running']);
    await setVisibility(page, 'hidden');
    await expect.poll(() => audioStates(page)).toEqual(['suspended']);
    await setVisibility(page, 'visible');
    await expect.poll(() => audioStates(page)).toEqual(['running']);

    await soundSwitch(page).click();
    await expect(soundSwitch(page)).toHaveText('音 切');
    await expect.poll(() => audioStates(page)).toEqual(['closed']);
    await page.reload();
    await expect(soundSwitch(page)).toHaveText('音 切');
    await page.getByRole('button', { name: '辻へ出る' }).click();
    await expect(board(page)).toBeVisible();
    expect(await audioStates(page)).toEqual([]);
    expect(await page.evaluate((key) => localStorage.getItem(key), SOUND_KEY)).toBe('{"on":false}');

    await soundSwitch(page).click();
    await expect.poll(() => audioStates(page)).toEqual(['running']);
    await page.getByRole('button', { name: 'ホームに戻る' }).click();
    await expect(board(page)).toBeHidden();
    // ホームへ戻るとき、サイト共通の停止処理（audio-cleanup.ts）が Tone.js の AudioContext を新しく作るので、このゲームの1つめだけを見る
    await expect.poll(async () => (await audioStates(page))[0]).toBe('closed');
  });

  test('音を鳴らしながら、1つの処理の中で続けて打っても、手が落ちない', async ({ page }) => {
    await page.goto(GAME_URL);
    await page.getByRole('button', { name: '辻へ出る' }).click();
    await expect.poll(() => audioStates(page)).toEqual(['running']);

    await page.evaluate(() =>
      ['ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowDown'].forEach((key) => window.dispatchEvent(new KeyboardEvent('keydown', { key })))
    );

    await expect(page.getByRole('status')).toHaveText('残り 7 手');
    expect(await audioStates(page)).toEqual(['running']);
  });

  for (const viewport of [
    { width: 1366, height: 680 },
    { width: 390, height: 844 },
    { width: 360, height: 640 },
  ]) {
    test(`${viewport.width}×${viewport.height} で、切り替えは押しやすい大きさで上の行に収まり、押しても盤面が動かない`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(GAME_URL);
      await page.getByRole('button', { name: '辻へ出る' }).click();
      const top = (): Promise<number> => board(page).evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
      const before = await top();

      await expect(soundSwitch(page)).toBeInViewport({ ratio: 1 });
      const size = await soundSwitch(page).boundingBox();
      expect(size?.width).toBeGreaterThanOrEqual(44);
      expect(size?.height).toBeGreaterThanOrEqual(44);
      // 稽古の盤面はボタンが3つ並ぶ。日付の行が折れて、盤面を押し下げない（3つのボタンの高さのまま）
      const barHeight = await page.getByTestId('tonight').evaluate((label) => label.parentElement?.getBoundingClientRect().height);
      expect(barHeight).toBe(44);

      await soundSwitch(page).click();
      await expect(soundSwitch(page)).toHaveText('音 切');
      expect(await top()).toBe(before);
      const resized = await soundSwitch(page).boundingBox();
      expect(resized?.width).toBe(size?.width);
    });
  }
});

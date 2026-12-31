/**
 * E2E テスト: Deep Sea Interceptor のプレイ中と結果の画面の動き
 *
 * 動きの定義が今の画面に効いているかを、ブラウザが実際に動かしている演出で確かめる。
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { changeGame } from './change-game';

const start = async (page: Page) => {
  await page.addInitScript(() => localStorage.setItem('game-notice-accepted:/deep-sea-shooter', 'true'));
  await page.goto('/deep-sea-shooter', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'START GAME' }).click();
  await expect(page.getByTestId('player')).toBeVisible();
};

/** 動きを減らす設定の規則が、今の画面にあるか */
const readProbeDuration = (page: Page) => page.evaluate(() => {
  const probe = document.createElement('div');
  probe.style.animation = 'probe 5s infinite';
  document.body.append(probe);
  const { animationDuration, animationIterationCount } = getComputedStyle(probe);
  probe.remove();
  return { seconds: parseFloat(animationDuration), count: animationIterationCount };
});

test('プレイ中にボスを倒すと、輪が広がること', async ({ page }) => {
  await start(page);
  await changeGame(page, 'defeatBoss');
  const ring = page.getByTestId('shockwave-ring');
  const width = () => ring.evaluate(element => element.getBoundingClientRect().width);
  const first = await width();
  await expect.poll(width, { timeout: 1500, intervals: [50] }).toBeGreaterThan(first * 2);
});

test.describe('動きを減らす設定', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('プレイ中も結果の画面でも、演出を繰り返さないこと', async ({ page }) => {
    await start(page);
    const playing = await readProbeDuration(page);
    await expect.poll(async () => {
      await changeGame(page, 'hitByVent');
      return page.getByText('MISSION FAILED').count();
    }).toBe(1);
    const result = await readProbeDuration(page);
    const isStill = ({ seconds, count }: typeof playing) => seconds < 0.01 && count === '1';
    expect({ playing: isStill(playing), result: isStill(result) }).toEqual({ playing: true, result: true });
  });
});

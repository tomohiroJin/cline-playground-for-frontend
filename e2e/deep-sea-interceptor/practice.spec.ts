/**
 * E2E テスト: Deep Sea Interceptor の失敗画面と、落ちた面の練習
 *
 * ステージ3まで遊んで進めると数分かかるので、ゲームの状態を直接書き換えて進める。
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { changeGame } from './change-game';

const reachStage = async (page: Page, stage: number) => {
  await changeGame(page, 'clearStage');
  await expect(page.getByText(new RegExp(`^STAGE ${stage}:`))).toBeVisible();
};

const fail = async (page: Page) => {
  await expect.poll(async () => {
    await changeGame(page, 'hitByVent');
    return page.getByText('MISSION FAILED').count();
  }).toBe(1);
};

const readStorage = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

test('ステージ3で失敗すると、原因を1つ出し、1回の操作でステージ3の練習が始まり、記録は変わらないこと', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('game-notice-accepted:/deep-sea-shooter', 'true'));
  await page.goto('/deep-sea-shooter', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'START GAME' }).click();
  await reachStage(page, 2);
  await reachStage(page, 3);
  await fail(page);

  await expect(page.getByText(/^(敵弾に当たった|敵に体当たりされた|機雷に触れた|熱水柱に触れた)$/)).toHaveCount(1);
  const highScore = await page.getByText(/^HIGH SCORE:/).textContent();
  const saved = await readStorage(page);

  await page.keyboard.press('Enter');
  await expect(page.getByText(/^STAGE 3:.*（練習）$/)).toBeVisible({ timeout: 3000 });

  // 練習で得点を増やしてから失敗する
  await reachStage(page, 4);
  await fail(page);
  await expect(page.getByText('練習の結果は、ランク・最高得点・実績に残りません')).toBeVisible();
  await expect(page.getByText(/^HIGH SCORE:/)).toHaveText(highScore ?? '');
  await expect(page.getByText(/^RANK:/)).toHaveCount(0);
  expect(await readStorage(page)).toBe(saved);

  await page.getByRole('button', { name: 'RETRY' }).click();
  await expect(page.getByText(/^STAGE 1:/)).toBeVisible();
  await expect(page.getByText(/（練習）/)).toHaveCount(0);
});

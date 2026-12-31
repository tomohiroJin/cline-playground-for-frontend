/**
 * E2E テスト: Deep Sea Interceptor の失敗画面と、落ちた面の練習
 *
 * ステージ3まで遊んで進めると数分かかるので、ゲームの状態を直接書き換えて進める。
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** ゲームの状態を書き換える（画面の部品が持つ参照を、React の内部からたどる） */
const changeGame = (page: Page, action: 'clearStage' | 'hitByVent') =>
  page.evaluate(kind => {
    type Hook = { memoizedState: unknown; next: Hook | null };
    type Fiber = { return: Fiber | null; memoizedState: Hook | null };
    type Game = {
      bossDefeated: boolean; bossDefeatedTime: number; invincible: boolean; player: { x: number };
      thermalVents: { x: number; width: number; active: boolean; startTime: number; warningTime: number }[];
    };
    const element = document.querySelector('[data-testid="player"]');
    if (!element) return; // もう結果の画面に移っている
    const key = Object.keys(element).find(name => name.startsWith('__reactFiber$')) ?? '';
    let fiber: Fiber | null = (element as unknown as Record<string, Fiber>)[key];
    while (fiber) {
      for (let hook = fiber.memoizedState; hook && typeof hook === 'object' && 'next' in hook; hook = hook.next) {
        const game = (hook.memoizedState as { current?: Game } | null)?.current;
        if (!game || typeof game !== 'object' || !('bossDefeatedTime' in game)) continue;
        if (kind === 'clearStage') {
          Object.assign(game, { bossDefeated: true, bossDefeatedTime: 1 });
        } else {
          game.invincible = false;
          game.thermalVents = [{ x: game.player.x, width: 80, active: true, startTime: Date.now(), warningTime: Date.now() }];
        }
        return;
      }
      fiber = fiber.return;
    }
    throw new Error('ゲームの状態が見つかりません');
  }, action);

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

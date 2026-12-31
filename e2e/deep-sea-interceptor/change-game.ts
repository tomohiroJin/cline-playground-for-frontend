/**
 * E2E テスト用: Deep Sea Interceptor のゲームの状態を直接書き換える
 */
import type { Page } from '@playwright/test';

/** ゲームの状態を書き換える（画面の部品が持つ参照を、React の内部からたどる） */
export const changeGame = (page: Page, action: 'clearStage' | 'defeatBoss' | 'hitByVent') =>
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
        } else if (kind === 'defeatBoss') {
          Object.assign(game, { bossDefeated: true, bossDefeatedTime: Date.now() });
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

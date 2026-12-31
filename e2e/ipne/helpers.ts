import { expect, type Page } from '@playwright/test';

/** 注意事項の確認を済ませた状態で IPNE を開き、最初のステージまで進める */
export const startIpne = async (page: Page, playerClass: '戦士' | '盗賊'): Promise<void> => {
  await page.addInitScript(() => localStorage.setItem('game-notice-accepted:/ipne', 'true'));
  await page.goto('/ipne');
  await page.getByText('タップしてゲームを開始').click();
  await page.getByRole('button', { name: 'ゲームを開始' }).click();
  await page.getByAltText(playerClass).click();
  await page.getByRole('button', { name: 'この職業で開始' }).click();
  await page.getByRole('button', { name: 'スキップ' }).click();
  await expect(page.getByRole('region', { name: 'ゲーム画面' })).toBeVisible();
};

/** 初回だけ出るチュートリアルを飛ばす */
export const skipTutorial = async (page: Page): Promise<void> => {
  await page.getByRole('dialog', { name: 'チュートリアル' }).getByRole('button', { name: 'スキップ' }).click();
};

interface FiberHook { memoizedState?: { current?: unknown }; next?: FiberHook }
interface Fiber { memoizedProps?: Record<string, unknown>; memoizedState?: FiberHook; return?: Fiber }

/**
 * 気力を満タンにして、最初の調査地点の隣へ移す
 *
 * 地点までは迷路の探索と戦いが要り、操作だけでたどり着くと長く不安定になるので、画面の内部の状態を直接書き換える。
 */
export const standNextToSurveyPoint = async (page: Page): Promise<void> => {
  await page.getByRole('img', { name: '迷路ゲーム画面' }).evaluate(canvas => {
    const fiberKey = Object.keys(canvas).find(key => key.startsWith('__reactFiber')) ?? '';
    let fiber = (canvas as unknown as Record<string, Fiber | undefined>)[fiberKey];
    let spot: { x: number; y: number } | undefined;
    for (; fiber; fiber = fiber.return) {
      const { map, surveyPoints } = (fiber.memoizedProps ?? {}) as {
        map?: number[][]; surveyPoints?: { x: number; y: number }[];
      };
      if (map && surveyPoints) {
        const { x, y } = surveyPoints[0];
        spot ??= [{ x, y: y + 1 }, { x, y: y - 1 }, { x: x + 1, y }, { x: x - 1, y }].find(at => map[at.y][at.x] === 0);
      }
      for (let hook = fiber.memoizedState; spot && hook?.memoizedState !== undefined; hook = hook.next) {
        const ref = hook.memoizedState as { current?: Record<string, unknown> } | null;
        if (ref?.current?.skillGauge === undefined) continue;
        // 次の更新で画面に反映される。調べ終えるまで倒れないようにもする
        ref.current = { ...ref.current, ...spot, skillGauge: 100, isInvincible: true, evadeUntil: Date.now() + 60_000 };
        return;
      }
    }
    throw new Error('プレイヤーの状態が見つかりません');
  });
};

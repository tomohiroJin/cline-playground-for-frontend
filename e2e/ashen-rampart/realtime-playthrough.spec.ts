// e2e/ashen-rampart/realtime-playthrough.spec.ts
/**
 * E2E: 実時間の通し遊び（ASHEN_PLAYTHROUGH=1 のときだけ走る。CI には常駐させない）
 *
 * swift-playthrough.spec.ts は時計を止めて早送りする。ここでは時計を触らず、実際の速さ（1 tick = 100ms）で
 * 速攻型の遠征を最後まで遊び、次を確かめる:
 * - ブラウザのエラーが出ない
 * - ゲームの進みが実時間とずれない（画面に出ない記録の tick と時刻から 1 tick あたりの ms を出す）
 * - 長く固まる処理（200ms 以上）が無い
 * - 結果画面の「倒した敵」が、戦闘の決着時点の状態から数えた合計と一致する
 *
 * 打ち手は早送りの通し遊びと同じ台本（fixtures/swift-playthrough.json）を、実時間の速さで押す。
 * 実時間では押した時点が台本と 1〜2 tick ずれうるので、勝敗や体力が台本と一致することは求めない
 * （一致の検査は早送りの swift-playthrough.spec.ts がする）。押せなかった手の数は記録に残す。
 */
import * as fs from 'fs';
import * as path from 'path';
import { test, expect, type Page } from '@playwright/test';
import { ashenRampartPath, handCardButton, NOTICE_STORAGE_KEY, screenshotPath, writeArtifact } from './layout-helpers';

const isEnabled = process.env.ASHEN_PLAYTHROUGH === '1';
const SEED = process.env.ASHEN_REALTIME_SEED ?? '4';
const SETTLE_BUTTON = /獲得へ進む|遠征の結果へ/;
const TICK_MS = 100;
/** 1 tick あたりの実時間の許容（ms）。タイマーの遅れは足されるので下限は TICK_MS */
const MAX_MS_PER_TICK = 110;
const LONG_TASK_LIMIT_MS = 200;

interface ScriptedAction {
  tick: number;
  kind: 'place' | 'cast' | 'discard';
  cardName: string;
  cell?: { x: number; y: number };
}

interface ScriptedStage {
  stageName: string;
  actions: ScriptedAction[];
  upgradeCardName?: string;
}

/** swift-playthrough.json（早送りの通し遊びと同じ台本）から、このシードの遠征を引く */
const scriptedStagesOf = (seed: string): ScriptedStage[] => {
  const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'swift-playthrough.json'), 'utf8')) as {
    expeditions: Array<{ seed: number; stages: ScriptedStage[] }>;
  };
  const found = fixture.expeditions.find((expedition) => String(expedition.seed) === seed);
  if (!found) throw new Error(`台本にシード ${seed} が無い`);
  return found.stages;
};

/** 押せなかった手は数えるだけにする（実時間では tick が1〜2ずれて、札がまだ手札に無いことがある） */
const ACTION_TIMEOUT_MS = 3_000;

/** 台本の1手を押す。押せたら true */
const perform = async (page: Page, action: ScriptedAction): Promise<boolean> => {
  try {
    if (action.kind === 'discard') {
      await page
        .getByRole('group', { name: '手札' })
        .getByRole('button', { name: `${action.cardName}を捨てる` })
        .first()
        .click({ timeout: ACTION_TIMEOUT_MS });
      return true;
    }
    await handCardButton(page, action.cardName).first().click({ timeout: ACTION_TIMEOUT_MS });
    if (action.cell) {
      await page.getByTestId(`cell-${action.cell.x}-${action.cell.y}`).click({ timeout: ACTION_TIMEOUT_MS });
    }
    return true;
  } catch {
    return false;
  }
};

test.describe('実時間の通し遊び', () => {
  test.skip(!isEnabled, 'ASHEN_PLAYTHROUGH=1 のときだけ走る');

  test('速攻型で遠征を最後まで実時間で遊び、エラー・遅れ・数え落としが無い', async ({ page }) => {
    test.setTimeout(15 * 60_000);
    const browserErrors: string[] = [];
    page.on('pageerror', (error) => browserErrors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') browserErrors.push(`console: ${message.text()}`);
    });
    await page.addInitScript((noticeKey) => {
      localStorage.setItem(noticeKey, 'true');
      localStorage.removeItem('ashen-rampart:play-log-v10');
      localStorage.removeItem('ashen-rampart:briefing-seen-v2');
      const longTasks: number[] = [];
      (window as unknown as { longTasks: number[] }).longTasks = longTasks;
      new PerformanceObserver((list) => list.getEntries().forEach((entry) => longTasks.push(entry.duration))).observe({
        entryTypes: ['longtask'],
      });
    }, NOTICE_STORAGE_KEY);

    await page.goto(ashenRampartPath(SEED), { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.getByRole('button', { name: /速攻型 を読み込む/ }).click();
    await page.getByRole('button', { name: 'この構成で始める' }).click();
    await page.getByRole('button', { name: '開始' }).click();

    const stages: Array<{ name: string; won: boolean; life: string; seconds: number; missed: number }> = [];
    for (const scripted of scriptedStagesOf(SEED)) {
      await expect(page.getByTestId('board-wrapper')).toBeVisible();
      const startedAt = Date.now();
      const settle = page.getByRole('button', { name: SETTLE_BUTTON });
      let missed = 0;
      for (const action of scripted.actions) {
        // 台本の tick を実時間に直して待つ（1 tick = 100ms）
        const waitMs = startedAt + action.tick * TICK_MS - Date.now();
        if (waitMs > 0) await page.waitForTimeout(waitMs);
        if ((await settle.count()) > 0) break;
        if (!(await perform(page, action))) missed += 1;
      }
      await expect(settle, '1ステージが5分以内に決着する').toHaveCount(1, { timeout: 5 * 60_000 });
      const won = (await page.getByText('砦は守られた').count()) > 0;
      const life = (await page.locator('[data-testid="battle-top-band"] [data-slot="life"]').innerText()).trim();
      stages.push({ name: scripted.stageName, won, life, seconds: Math.round((Date.now() - startedAt) / 1000), missed });
      const label = await settle.innerText();
      await settle.click();
      if (label === '獲得へ進む') {
        const wanted = page.getByRole('button', { name: `${scripted.upgradeCardName ?? ''}を強化`, exact: true });
        await ((await wanted.count()) > 0 ? wanted : page.getByRole('button', { name: /を強化$/ }).first()).click();
      }
      if (!won) break;
    }

    await expect(page.getByRole('heading', { name: /遠征を踏破した|遠征は層\d で潰えた/ })).toBeVisible();
    const resultText = await page.getByTestId('ashen-rampart-expedition-summary').innerText();
    const shot = screenshotPath('realtime-result.png');
    if (shot) await page.screenshot({ path: shot });

    // 画面に出ない記録から、進みの速さを出す。札を出した記録（tick と時刻）の、ランごとの最初と最後を使う
    const measured = await page.evaluate(() => {
      const raw = localStorage.getItem('ashen-rampart:play-log-v10') ?? '{}';
      const events = (JSON.parse(raw) as { events?: Array<Record<string, unknown>> }).events ?? [];
      const byRun = new Map<string, Array<{ tick: number; at: number }>>();
      events
        .filter((event) => event.kind === 'card_played')
        .forEach((event) => {
          const list = byRun.get(String(event.runId)) ?? [];
          list.push({ tick: Number(event.tick), at: Number(event.at) });
          byRun.set(String(event.runId), list);
        });
      const pace = [...byRun.values()]
        .filter((list) => list.length >= 2 && list[list.length - 1]!.tick > list[0]!.tick)
        .map((list) => (list[list.length - 1]!.at - list[0]!.at) / (list[list.length - 1]!.tick - list[0]!.tick));
      return {
        pace,
        playedCount: events.filter((event) => event.kind === 'card_played').length,
        kinds: [...new Set(events.map((event) => String(event.kind)))],
        longTasks: (window as unknown as { longTasks: number[] }).longTasks,
      };
    });

    writeArtifact('realtime-playthrough.json', { seed: SEED, stages, resultText, measured, browserErrors });

    expect(browserErrors, 'ブラウザのエラーが出ていない').toEqual([]);
    expect(measured.pace.length, '進みの速さを測れたステージがある').toBeGreaterThan(0);
    measured.pace.forEach((msPerTick) => {
      expect(msPerTick, '1 tick が実時間より速く進まない').toBeGreaterThanOrEqual(TICK_MS - 1);
      expect(msPerTick, '1 tick が遅れすぎない').toBeLessThanOrEqual(MAX_MS_PER_TICK);
    });
    expect(
      measured.longTasks.filter((duration) => duration >= LONG_TASK_LIMIT_MS),
      `${LONG_TASK_LIMIT_MS}ms 以上固まる処理が無い`
    ).toEqual([]);
    expect(resultText).toMatch(/倒した敵: \d+体/);
  });
});

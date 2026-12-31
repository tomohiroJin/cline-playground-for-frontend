// e2e/ashen-rampart/swift-playthrough.spec.ts
/**
 * E2E: 速攻型の通し遊び（ASHEN_PLAYTHROUGH=1 のときだけ走る。CI には常駐させない）
 *
 * 較正はドメインの関数を直接回すだけで、画面を通らない。ここでは速攻型プリセットで遠征を
 * 最後まで（強化あり）、**実際の画面を押して**遊び、ステージごとの勝敗・砦の体力・結果画面の道のりと
 * 倒した敵の数が、同じ操作をドメインで回した台本（fixtures/swift-playthrough.json）と一致するかを確かめる。
 * あわせて、遊んでいる間にブラウザのエラーが1件も出ないことを確かめる。
 *
 * 台本は `ASHEN_RAMPART_PLAYTHROUGH=1 ASHEN_RAMPART_PLAYTHROUGH_SEEDS=1-12 npx jest swift-playthrough.manual` で作る。
 * **速攻型プリセット・札の数値・敵の台本を変えたら作り直すこと。**
 *
 * 実行（ビルド済みの dist で）:
 *   npm run build && ASHEN_PLAYTHROUGH=1 CI=1 npx playwright test e2e/ashen-rampart/swift-playthrough.spec.ts --retries=0
 */
import * as fs from 'fs';
import * as path from 'path';
import { test, expect, type Page } from '@playwright/test';
import { beginStage, advanceTicks, handCardButton, screenshotPath, startExpedition, writeArtifact } from './layout-helpers';

type PlaythroughAction =
  | { tick: number; kind: 'place'; cardName: string; cell: { x: number; y: number } }
  | { tick: number; kind: 'cast'; cardName: string }
  | { tick: number; kind: 'discard'; cardName: string };

interface StagePlaythrough {
  stageId: string;
  stageName: string;
  tier: number;
  actions: PlaythroughAction[];
  won: boolean;
  lifeLeft: number;
  endTick: number;
  enemiesDefeated: number;
  upgradeCardName?: string;
}

interface ExpeditionPlaythrough {
  seed: number;
  cleared: boolean;
  stages: StagePlaythrough[];
}

const FIXTURE_PATH = path.join(__dirname, 'fixtures', 'swift-playthrough.json');
const isEnabled = process.env.ASHEN_PLAYTHROUGH === '1';
const expeditions: ExpeditionPlaythrough[] = isEnabled
  ? (JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as { expeditions: ExpeditionPlaythrough[] }).expeditions
  : [];

const SETTLE_BUTTON = /獲得へ進む|遠征の結果へ/;
/** 決着の tick の後、決着ボタンが出るまでに進めてよい余分の tick（1つずれの余裕） */
const SETTLE_SLACK_TICKS = 3;
const TIER_COUNT = 3;

/** 台本の1手を画面で押す */
const perform = async (page: Page, action: PlaythroughAction): Promise<void> => {
  if (action.kind === 'discard') {
    await page.getByRole('group', { name: '手札' }).getByRole('button', { name: `${action.cardName}を捨てる` }).first().click();
    return;
  }
  await handCardButton(page, action.cardName).first().click();
  if (action.kind === 'place') await page.getByTestId(`cell-${action.cell.x}-${action.cell.y}`).click();
};

/** 1ステージを台本どおりに遊び、決着ボタンが出たところで止める。決着までに進めた tick を返す */
const playStage = async (page: Page, stage: StagePlaythrough): Promise<number> => {
  let tick = 0;
  for (const action of stage.actions) {
    await advanceTicks(page, action.tick - tick);
    tick = action.tick;
    await perform(page, action);
  }
  // 決着の直前までは決着していないこと（早すぎる決着は台本とのずれ）
  if (stage.endTick - 1 > tick) {
    await advanceTicks(page, stage.endTick - 1 - tick);
    tick = stage.endTick - 1;
    await expect(page.getByRole('button', { name: SETTLE_BUTTON }), `${stage.stageName}: 決着が早すぎる`).toHaveCount(0);
  }
  const settle = page.getByRole('button', { name: SETTLE_BUTTON });
  while ((await settle.count()) === 0 && tick < stage.endTick + SETTLE_SLACK_TICKS) {
    await advanceTicks(page, 1);
    tick += 1;
  }
  await expect(settle, `${stage.stageName}: tick ${stage.endTick} で決着するはず`).toHaveCount(1);
  return tick;
};

/** 通した敵の内訳（Issue #460）。通していなければ付かない */
const LEAKS = '(通した敵: .+)?';

const journeyRowOf = (stage: StagePlaythrough | undefined, tier: number): RegExp => {
  if (stage === undefined) return new RegExp(`^層${tier} .+: 届かず$`);
  return stage.won
    ? new RegExp(`^層${tier} ${stage.stageName}: 守り切った（砦 ${stage.lifeLeft} / 12）${LEAKS}$`)
    : new RegExp(`^層${tier} ${stage.stageName}: 潰えた${LEAKS}$`);
};

test.describe('速攻型の通し遊び', () => {
  test.skip(!isEnabled, 'ASHEN_PLAYTHROUGH=1 のときだけ走る');

  for (const expedition of expeditions) {
    test(`シード ${expedition.seed}: 画面で遊んだ結果が台本と一致し、エラーが出ない`, async ({ page }) => {
      test.setTimeout(10 * 60_000);
      const browserErrors: string[] = [];
      page.on('pageerror', (error) => browserErrors.push(`pageerror: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') browserErrors.push(`console: ${message.text()}`);
      });

      await startExpedition(page, { seed: String(expedition.seed), installClock: true });
      const settleTicks: number[] = [];

      for (const [index, stage] of expedition.stages.entries()) {
        await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText(`層 ${stage.tier} / 3`);
        await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText(stage.stageName);
        // 層1 の「開始」は startExpedition が押している
        if (index > 0) await beginStage(page);
        settleTicks.push(await playStage(page, stage));

        await expect(page.getByText(stage.won ? '砦は守られた' : '城壁は灰燼に帰した')).toBeVisible();
        await expect(page.getByTestId('battle-top-band')).toContainText(`${stage.lifeLeft} / 12`);
        const shot = screenshotPath(`playthrough-seed${expedition.seed}-stage${index + 1}.png`);
        if (shot) await page.screenshot({ path: shot });
        await page.getByRole('button', { name: SETTLE_BUTTON }).click();

        if (stage.upgradeCardName !== undefined) {
          await page.getByRole('button', { name: `${stage.upgradeCardName}を強化`, exact: true }).click();
        }
      }

      // 結果画面
      await expect(
        page.getByRole('heading', {
          name: expedition.cleared ? '遠征を踏破した' : `遠征は層${expedition.stages.length} で潰えた`,
        })
      ).toBeVisible();
      const rows = page.getByRole('list', { name: '遠征の道のり' }).getByRole('listitem');
      for (let tier = 1; tier <= TIER_COUNT; tier += 1) {
        await expect(rows.nth(tier - 1)).toHaveText(journeyRowOf(expedition.stages[tier - 1], tier));
      }
      const defeated = expedition.stages.reduce((sum, stage) => sum + stage.enemiesDefeated, 0);
      await expect(page.getByText(`倒した敵: ${defeated}体`)).toBeVisible();
      // 踏破した遠征だけ、並びに印が付き、開き直しても残る（Issue #460）
      if (expedition.cleared) {
        const life = expedition.stages[expedition.stages.length - 1]!.lifeLeft;
        const mark = `8通り中1つ踏破。この並びは最高で砦 ${life} / 12`;
        await expect(page.getByTestId('route-record')).toHaveText(mark);
        const saved = await page.evaluate(() => localStorage.getItem('ashen-rampart:route-records-v1'));
        expect(Object.values(JSON.parse(saved ?? '{}') as Record<string, number>)).toEqual([life]);
      } else {
        await expect(page.getByTestId('route-record')).toHaveCount(0);
      }
      const resultShot = screenshotPath(`playthrough-seed${expedition.seed}-result.png`);
      if (resultShot) await page.screenshot({ path: resultShot });

      writeArtifact(`playthrough-seed${expedition.seed}.json`, {
        seed: expedition.seed,
        cleared: expedition.cleared,
        settleTicks,
        expectedEndTicks: expedition.stages.map((stage) => stage.endTick),
        browserErrors,
      });
      expect(browserErrors, 'ブラウザのエラーが出ていない').toEqual([]);
    });
  }
});

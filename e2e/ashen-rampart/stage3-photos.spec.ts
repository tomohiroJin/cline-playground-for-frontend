// e2e/ashen-rampart/stage3-photos.spec.ts
/**
 * E2E: 本番6ステージの開始直後の撮影（反復7 段階3・計画 Task 7 Step 1・設計書 §8）
 *
 * 本人に見せる画像を作るだけ。ASHEN_LAYOUT_OUT が要る。1280×720 で6枚
 * （…-stage3-<ステージの id>.png）。
 *
 * - 層1 の2本はシードで直接引く（1 → 涸れ沢・4 → 隘路。stage-pool.test.ts が対応を守る）
 * - 層2・3 の4本は fixtures/stage3-routes.json の台本を再生して、前の層を勝ち進めて到達する。
 *   台本は application/simulation/e2e-fixtures.manual.test.ts の「6ステージ」が書く
 *   （城下の台本 reach-castle-town.json と同じ作り方。勝った後は3択の先頭を強化する）
 *
 * 撮る直前に、遠征の帯に層とステージ名が出ていることを表明する
 * （枚数や名前が合っていても、画像が1枚ずつずれることがあった）。
 */
import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import {
  beginStage,
  playScript,
  proceedToOffer,
  screenshotPath,
  startExpedition,
  type ScriptAction,
} from './layout-helpers';

test.skip(!process.env.ASHEN_LAYOUT_OUT, '撮影の出力先が要る');

test.use({ viewport: { width: 1280, height: 720 } });

const PHOTO_PREFIX = '2026-12-06-ashen-rampart-iteration7-stage3';

interface Stage3Route {
  seed: string;
  /** 対象の層より前の各層の台本と、勝った後に強化する札の基の名前 */
  stages: Array<{ actions: ScriptAction[]; upgradeCardName: string }>;
  /** 確かめ用。このシードの遠征の3ステージの id */
  stageIds: string[];
}

interface Stage3RoutesFixture {
  deck: Record<string, number>;
  routes: Record<string, Stage3Route>;
}

/**
 * 台本を読む。読み込みをテストの中で呼ぶのは、台本がまだ無いときに
 * spec の他のテストまで読み込みで落とさないため（reachCastleTownOf と同じ）
 */
const stage3RoutesOf = (): Stage3RoutesFixture =>
  JSON.parse(
    fs.readFileSync(path.join(__dirname, 'fixtures', 'stage3-routes.json'), 'utf8')
  ) as Stage3RoutesFixture;

/** 撮る6ステージ。seed があるもの（層1）はシードで直接引き、無いものは台本で到達する */
const STAGES: ReadonlyArray<{ id: string; name: string; tier: number; seed?: string }> = [
  { id: 'narrows', name: '隘路', tier: 1, seed: '4' },
  { id: 'dry-creek', name: '涸れ沢', tier: 1, seed: '1' },
  { id: 'quarry', name: '石切場', tier: 2 },
  { id: 'raven-valley', name: '鴉の谷', tier: 2 },
  { id: 'castle-town', name: '城下', tier: 3 },
  { id: 'ash-hill', name: '灰の丘', tier: 3 },
];

for (const stage of STAGES) {
  test(`${stage.name}（層${stage.tier}）の開始直後の戦闘画面を撮る`, async ({ page }) => {
    // 層2・3 は前の層を台本で勝ち進めるので、1本で数分かかる
    test.setTimeout(10 * 60 * 1000);
    const fixture = stage3RoutesOf();
    if (stage.seed !== undefined) {
      await startExpedition(page, { deck: fixture.deck, seed: stage.seed, installClock: true });
    } else {
      const route = fixture.routes[stage.id];
      if (!route) throw new Error(`台本に ${stage.id} が無い`);
      // 台本の前提（このシードで対象の層に対象のステージが出る・前の層の台本がそろっている）
      expect(route.stageIds[stage.tier - 1]).toBe(stage.id);
      expect(route.stages).toHaveLength(stage.tier - 1);
      await startExpedition(page, { deck: fixture.deck, seed: route.seed, installClock: true });
      for (const [index, script] of route.stages.entries()) {
        await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText(`層 ${index + 1} / 3`);
        await playScript(page, script.actions);
        await proceedToOffer(page);
        await page.getByRole('button', { name: `${script.upgradeCardName}を強化` }).click();
        await beginStage(page);
      }
    }

    // 撮る直前に、帯の層とステージ名、盤面と手札が出ていることを表明する
    const progress = page.getByRole('status', { name: '遠征の進み具合' });
    await expect(progress).toContainText(`層 ${stage.tier} / 3`);
    await expect(progress).toContainText(stage.name);
    await expect(page.getByTestId('board-wrapper')).toBeVisible();
    await expect(page.getByRole('group', { name: '手札' })).toBeVisible();
    const file = screenshotPath(`${PHOTO_PREFIX}-${stage.id}.png`);
    if (file) await page.screenshot({ path: file, animations: 'disabled' });
  });
}

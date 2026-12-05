/**
 * 獲得＝強化の参考の測定（獲得を強化に作り直した計画 Task 6 Step 1・設計書 §8）
 *
 * **出口の関門ではない。** 強化は層1 の後から効くので、層2・層3 で
 * 「強化しない腕（noAcquire）」と「強化した腕」の勝率と、漏れで失ったライフの平均を比べる。
 * 見るのは「強化した腕が層2・層3 で改善する」ことだけで、数値の見直しは段階4 の較正で行う。
 *
 * 比べ方: **同じシード・同じプリセットで、両方の腕がそのステージに挑んだ組だけ**を数える。
 * 強化した腕のほうが層3 に多く着くと、層3 の母集団が腕ごとに違ってしまうため
 * （層2 は層1 が強化の前なので、どの腕も同じ組が挑む）。
 *
 * 腕:
 * - `noAcquire`: 強化しない（基準）
 * - `randomAcquireOf`: 3択から無作為に強化する（**止まる条件はこの腕で見る**）
 * - `cheapestAcquire`: 最も安い札を強化する（魔力炉ばかり選ぶので参考）
 *
 * 止まる条件（設計書 §8）: `randomAcquireOf` の漏れの平均が層2・層3 の**両方で**
 * `noAcquire` より少なくならなければ赤にする（結果の JSON は先に書く）。
 *
 * シードは 1〜200（親の設計書 §6.1 の調整帯・確認帯を避ける）。行動は素直な戦略（greedyStrategy）。
 *
 * CI には常駐させない。実行するには:
 *   ASHEN_RAMPART_UPGRADE_EFFECT=1 npx jest src/features/ashen-rampart/application/simulation/upgrade-effect.manual.test.ts --silent=false
 */
import * as fs from 'fs';
import * as path from 'path';
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { greedyStrategy } from '../../domain/combat/run-simulation';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import {
  cheapestAcquire, noAcquire, randomAcquireOf, simulateExpedition,
  type AcquireStrategy, type ExpeditionSimulationResult,
} from './expedition-simulation';

const isEnabled = process.env.ASHEN_RAMPART_UPGRADE_EFFECT === '1';

const SEED_FROM = 1;
const SEED_TO = 200;
/**
 * 無作為の腕の乱数のシードを遠征のシードからずらす量
 *
 * 遠征のシードそのものを使うと、3択の抽選と同じ乱数の並びを引きうる（派生シードは別だが、
 * 念のため離す）。値に意味はない
 */
const RANDOM_ARM_SEED_OFFSET = 1_000_003;
/** 比べる層（強化は層1 の後から効く） */
const COMPARED_TIERS = [2, 3] as const;
/** 1,200 遠征を回すので長めにとる */
const TIMEOUT_MS = 30 * 60 * 1000;
/** 結果の書き出し先（リポジトリの docs/superpowers/specs） */
const OUTPUT_PATH = path.resolve(
  __dirname,
  '../../../../../docs/superpowers/specs/2026-12-05-ashen-rampart-iteration7-upgrade-effect.json'
);

type ArmName = 'noAcquire' | 'randomAcquireOf' | 'cheapestAcquire';
type Tier = (typeof COMPARED_TIERS)[number];

/** 腕ごとの獲得の戦略。無作為の腕は遠征ごとに乱数を作り直す（遠征どうしで乱数を共有しない） */
const acquireOf = (arm: ArmName, seed: number): AcquireStrategy => {
  if (arm === 'noAcquire') return noAcquire;
  if (arm === 'cheapestAcquire') return cheapestAcquire;
  const rng = createSeededRandom(seed + RANDOM_ARM_SEED_OFFSET);
  return randomAcquireOf(() => rng.random());
};

const ARMS: readonly ArmName[] = ['noAcquire', 'randomAcquireOf', 'cheapestAcquire'];
const TREATED_ARMS: readonly Exclude<ArmName, 'noAcquire'>[] = ['randomAcquireOf', 'cheapestAcquire'];

/** 1遠征の生の記録（JSON に残す） */
interface RunRecord {
  preset: string;
  seed: number;
  arm: ArmName;
  outcome: ExpeditionSimulationResult['outcome'];
  /** 強化した基の id の並び */
  acquired: readonly string[];
  /** 添字 = 層 - 1（負けたら遠征が終わるので、挑んだ層だけが並ぶ） */
  stages: Array<{ stageId: string; won: boolean; leakLifeLost: number; lifeLeft: number }>;
}

const runOf = (preset: string, seed: number, arm: ArmName): RunRecord => {
  const result = simulateExpedition({
    initialDeck: PRESET_DECKS[preset]!.cards,
    seed,
    strategy: greedyStrategy,
    acquire: acquireOf(arm, seed),
    randomFactory: createSeededRandom,
  });
  return {
    preset,
    seed,
    arm,
    outcome: result.outcome,
    acquired: result.acquired,
    stages: result.stageOutcomes.map(({ stageId, won, leakLifeLost, lifeLeft }) => ({
      stageId, won, leakLifeLost, lifeLeft,
    })),
  };
};

/** その層のステージの記録（挑んでいなければ undefined） */
const stageAt = (run: RunRecord, tier: Tier): RunRecord['stages'][number] | undefined => run.stages[tier - 1];

interface ArmSummary {
  wins: number;
  winRate: number;
  leakMean: number;
}

/** 1組（同じプリセット・同じシード）の比較 */
interface PairedComparison {
  tier: Tier;
  treatedArm: Exclude<ArmName, 'noAcquire'>;
  /** 両方の腕がその層に挑んだ組の数 */
  pairs: number;
  noAcquire: ArmSummary;
  treated: ArmSummary;
  /** treated − noAcquire（負なら強化した腕のほうが漏れが少ない） */
  leakMeanDiff: number;
}

const summaryOf = (stages: ReadonlyArray<RunRecord['stages'][number]>): ArmSummary => {
  const wins = stages.filter((stage) => stage.won).length;
  const leaks = stages.reduce((sum, stage) => sum + stage.leakLifeLost, 0);
  const count = stages.length;
  return {
    wins,
    winRate: count === 0 ? 0 : wins / count,
    leakMean: count === 0 ? 0 : leaks / count,
  };
};

/** 同じプリセット・同じシードで、両方の腕がその層に挑んだ組だけを比べる */
const compare = (
  runs: readonly RunRecord[],
  tier: Tier,
  treatedArm: Exclude<ArmName, 'noAcquire'>
): PairedComparison => {
  const keyOf = (run: RunRecord): string => `${run.preset}:${run.seed}`;
  const baseByKey = new Map(runs.filter((run) => run.arm === 'noAcquire').map((run) => [keyOf(run), run]));
  const paired = runs
    .filter((run) => run.arm === treatedArm)
    .flatMap((treated) => {
      const base = baseByKey.get(keyOf(treated));
      const baseStage = base && stageAt(base, tier);
      const treatedStage = stageAt(treated, tier);
      return baseStage && treatedStage ? [{ baseStage, treatedStage }] : [];
    });
  const noAcquireSummary = summaryOf(paired.map((pair) => pair.baseStage));
  const treatedSummary = summaryOf(paired.map((pair) => pair.treatedStage));
  return {
    tier,
    treatedArm,
    pairs: paired.length,
    noAcquire: noAcquireSummary,
    treated: treatedSummary,
    leakMeanDiff: treatedSummary.leakMean - noAcquireSummary.leakMean,
  };
};

const formatComparison = (c: PairedComparison): string =>
  [
    `層${c.tier} ${c.treatedArm} 対 noAcquire（組 ${c.pairs}）`,
    `  勝率 ${(c.treated.winRate * 100).toFixed(1)}% 対 ${(c.noAcquire.winRate * 100).toFixed(1)}%`,
    `  漏れの平均 ${c.treated.leakMean.toFixed(3)} 対 ${c.noAcquire.leakMean.toFixed(3)}（差 ${c.leakMeanDiff.toFixed(3)}）`,
  ].join('\n');

(isEnabled ? describe : describe.skip)('獲得＝強化の参考の測定（計画 Task 6 Step 1）', () => {
  it(
    '層2・層3 で、強化した腕と強化しない腕の勝率と漏れの平均を比べる',
    () => {
      const presets = Object.keys(PRESET_DECKS);
      const runs: RunRecord[] = presets.flatMap((preset) =>
        Array.from({ length: SEED_TO - SEED_FROM + 1 }, (_, i) => SEED_FROM + i).flatMap((seed) =>
          ARMS.map((arm) => runOf(preset, seed, arm))
        )
      );

      const comparisons = COMPARED_TIERS.flatMap((tier) => TREATED_ARMS.map((arm) => compare(runs, tier, arm)));
      const byPreset = presets.map((preset) => ({
        preset,
        comparisons: COMPARED_TIERS.flatMap((tier) =>
          TREATED_ARMS.map((arm) => compare(runs.filter((run) => run.preset === preset), tier, arm))
        ),
      }));

      fs.writeFileSync(
        OUTPUT_PATH,
        `${JSON.stringify(
          {
            measuredOn: new Date().toISOString().slice(0, 10),
            plan: 'docs/superpowers/plans/2026-12-05-ashen-rampart-iteration7-upgrade.md Task 6 Step 1',
            seeds: { from: SEED_FROM, to: SEED_TO },
            presets,
            strategy: 'greedyStrategy',
            arms: ARMS,
            pairing: '同じプリセット・同じシードで、両方の腕がその層に挑んだ組だけ',
            leakMetric: 'leakLifeLost = その層のステージでの leak イベントの数（1件でライフ1）',
            stopCondition: 'randomAcquireOf の漏れの平均が層2・層3 の両方で noAcquire より少なくならなければ止める',
            comparisons,
            byPreset,
            runs,
          },
          null,
          2
        )}\n`,
        'utf8'
      );
      console.log(comparisons.map(formatComparison).join('\n'));

      // 母集団が空なら比較が成立しない（それ自体が発見なので赤にする）
      comparisons.forEach((c) => expect(c.pairs).toBeGreaterThan(0));
      // 止まる条件（設計書 §8）: 無作為に強化した腕が層2・層3 の両方で漏れを減らす
      const randomArm = comparisons.filter((c) => c.treatedArm === 'randomAcquireOf');
      // 失敗の表示でどの層が改善しなかったかが分かるよう、層と結果を組にして表明する
      expect(randomArm.map((c) => ({ tier: c.tier, isImproved: c.leakMeanDiff < 0 }))).toEqual(
        COMPARED_TIERS.map((tier) => ({ tier, isImproved: true }))
      );
    },
    TIMEOUT_MS
  );
});

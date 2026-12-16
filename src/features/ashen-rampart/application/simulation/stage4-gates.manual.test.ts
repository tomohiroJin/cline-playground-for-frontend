/**
 * 段階4 の出口ゲート `C1`〜`C5` の測定（設計書 2026-12-06-ashen-rampart-iteration7-stage4-design.md §2・§3・§5）
 *
 * 反復7 の記録。反復8 の台本・デッキでは閾値の意味が変わる（反復8 は iteration8-gates.manual.test.ts）。
 *
 * **これは測定であって合否判定ではない。** ゲートの Pass/Fail と値を JSON に書き出すだけで、
 * テストの表明は「JSON を書き出したこと」に限る。判定は JSON を読んでコントローラがする。
 *
 * **載せなかったセルを作らない**（§6）。デッキ別・ステージ別の全値と、ランごとの生の値を書き出す。
 *
 * CI には常駐させない。環境変数が無ければ skip される。実行方法:
 *   ASHEN_RAMPART_STAGE4_GATES=1 \
 *   ASHEN_RAMPART_STAGE4_SEEDS=1451-1650 \
 *   ASHEN_RAMPART_STAGE4_OUT=/path/to/out.json \
 *   npx jest stage4-gates --silent=false
 * コミットのハッシュは `ASHEN_RAMPART_COMMIT` があればそれを、無ければ `git rev-parse HEAD` を使う。
 *
 * **読みの分かれ目は事前登録 §5.0（コミット a2831108）の決めに従う**:
 *   - `C4` の分子は山札が尽きる前に勝ったランも含める（`readingIncludeUnexhausted`）。もう一方の読みの値も残す
 *   - 判定項目5・6 の 75 パーセンタイルは、製品の腕のステージ単位のラン（両デッキ・6ステージ・打ち切りを除く）の
 *     nearest-rank で出す。Pass/Fail は実プレイの後に判定するので `pass: null` のまま値だけ出す
 */
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import type { RunOutcome } from '../../domain/combat/combat-state';
import type { EnemyAbilityOverrides } from '../../domain/combat/enemies';
import { greedyStrategy, SIMULATION_MAX_TICKS } from '../../domain/combat/run-simulation';
import { STAGES } from '../../domain/expedition/stage-pool';
import type { StageDefinition, StageTier } from '../../domain/expedition/stage-definition';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { randomAcquireOf, simulateExpedition } from './expedition-simulation';
import { runStageForCalibration, WITHOUT_ARMOR_AND_HEAL } from './stage-calibration';

const isEnabled = process.env.ASHEN_RAMPART_STAGE4_GATES === '1';

/** 1回の実行にかけてよい時間（4000 ステージ＋400 遠征を想定して余裕を持たせる） */
const TEST_TIMEOUT_MS = 2 * 60 * 60 * 1000;

const DECK_IDS = ['swift', 'heavy'] as const;
type DeckId = (typeof DECK_IDS)[number];
const TIERS: readonly StageTier[] = [1, 2, 3];

/** `C1`・`C3` の閾値（ポイント）。比較は整数の交差積でする（浮動小数の丸めで境界がずれないように） */
const MIN_GAP_POINTS = 5;
/** `C2` の帯（％。両端を含む） */
const C2_MIN_PERCENT = 50;
const C2_MAX_PERCENT = 80;
/** `C4` の上限（％。以下で Pass） */
const C4_MAX_PERCENT = 50;
/** `C5` の下限（％。以上で Pass） */
const C5_MIN_PERCENT = 30;

/** `C3` の4ステージ（§3 が名前で挙げたもの: 石切場・鴉の谷・城下・灰の丘） */
const C3_STAGE_IDS = ['quarry', 'raven-valley', 'castle-town', 'ash-hill'] as const;

// ---------------------------------------------------------------- 入力

interface SeedRange {
  from: number;
  to: number;
}

const parseSeedRange = (raw: string | undefined): SeedRange => {
  if (raw === undefined || raw === '') {
    throw new Error('ASHEN_RAMPART_STAGE4_SEEDS が無い（例: 1451-1650）');
  }
  const match = /^(\d+)-(\d+)$/.exec(raw);
  if (!match) throw new Error(`ASHEN_RAMPART_STAGE4_SEEDS の形が違う: ${raw}（例: 1451-1650）`);
  const from = Number(match[1]);
  const to = Number(match[2]);
  if (from > to) throw new Error(`ASHEN_RAMPART_STAGE4_SEEDS の始まりが終わりより大きい: ${raw}`);
  return { from, to };
};

const requireOutPath = (raw: string | undefined): string => {
  if (raw === undefined || raw === '') throw new Error('ASHEN_RAMPART_STAGE4_OUT が無い（書き出すファイルのパス）');
  return path.resolve(raw);
};

const gitOutput = (args: readonly string[]): string =>
  execFileSync('git', [...args], { encoding: 'utf8' }).trim();

const commitInfo = (): { commit: string; source: 'env' | 'git'; workingTreeClean: boolean } => {
  const fromEnv = process.env.ASHEN_RAMPART_COMMIT;
  const workingTreeClean = gitOutput(['status', '--porcelain']) === '';
  if (fromEnv !== undefined && fromEnv !== '') return { commit: fromEnv, source: 'env', workingTreeClean };
  return { commit: gitOutput(['rev-parse', 'HEAD']), source: 'git', workingTreeClean };
};

const seedsOf = ({ from, to }: SeedRange): number[] =>
  Array.from({ length: to - from + 1 }, (_unused, i) => from + i);

const cardsOf = (deckId: DeckId): readonly string[] => {
  const deck = PRESET_DECKS[deckId];
  if (!deck) throw new Error(`プリセットが無い: ${deckId}`);
  return deck.cards;
};

const stageById = (id: string): StageDefinition => {
  const stage = STAGES.find((s) => s.id === id);
  if (!stage) throw new Error(`ステージが無い: ${id}`);
  return stage;
};

/** 盾衛か癒し手が出るか（`C3` の4ステージが製品のデータと一致するかの照合用） */
const usesWardenOrMender = (stage: StageDefinition): boolean =>
  stage.waves.some((w) => w.entries.some((e) => e.enemyId === 'warden' || e.enemyId === 'mender'));

// ---------------------------------------------------------------- ステージ単位のラン

/** ステージ単位の1ランの生の値（イベント列は持たない） */
interface StageRunRow {
  seed: number;
  outcome: RunOutcome;
  ticks: number;
  lifeLeft: number;
  /** 尽きなかったら null */
  exhaustedTick: number | null;
  leaksAfterExhausted: number;
  leaksTotal: number;
  lastPlayTick: number;
  manaIncomeTotal: number;
  lastPlayMana: number;
}

const runStage = (
  stage: StageDefinition,
  cards: readonly string[],
  seed: number,
  enemyOverrides?: EnemyAbilityOverrides
): StageRunRow => {
  const r = runStageForCalibration({
    stage, cards, seed, strategy: greedyStrategy, randomFactory: createSeededRandom, enemyOverrides,
  });
  return {
    seed,
    outcome: r.outcome,
    ticks: r.ticks,
    lifeLeft: r.lifeLeft,
    exhaustedTick: r.exhaustedTick ?? null,
    leaksAfterExhausted: r.leaksAfterExhausted,
    leaksTotal: r.leaksTotal,
    lastPlayTick: r.lastPlayTick,
    manaIncomeTotal: r.manaIncomeTotal,
    lastPlayMana: r.lastPlayMana,
  };
};

const countBy = <T>(rows: readonly T[], pred: (row: T) => boolean): number => rows.filter(pred).length;

const meanOf = (values: readonly number[]): number | null =>
  values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;

const percentOf = (count: number, total: number): number | null => (total === 0 ? null : (count / total) * 100);

/** ステージ1本の集計（`C1`・`C4`・`C5` の材料と、§3 の注記が載せよと言った値） */
interface StageCell {
  stageId: string;
  stageName: string;
  tier: StageTier;
  runs: number;
  wins: number;
  losses: number;
  /** `SIMULATION_MAX_TICKS` で打ち切り（勝ちに数えない・分母に入れる。§2） */
  timeouts: number;
  winPercent: number | null;
  c4: {
    /** 勝ち、かつ山札が尽き、かつ尽きた後の漏れが 0 */
    wonExhaustedNoLeakAfter: number;
    /** 勝ち、かつ山札が尽きる前に決着（尽きた後の漏れは定義上 0 件） */
    wonBeforeExhausted: number;
    /** 山札が尽きる前に決着したランの件数（勝ち・負け・打ち切りすべて。§3 の注記） */
    settledBeforeExhausted: number;
    /** 尽きた後の漏れの平均。尽きる前に決着したランを 0 件として含める */
    meanLeaksAfterExhaustedAll: number | null;
    meanLeaksAfterExhaustedWon: number | null;
    meanLeaksAfterExhaustedLost: number | null;
    meanLeaksAfterExhaustedTimeout: number | null;
    /** 尽きた後の漏れの平均。山札が尽きたランだけ */
    meanLeaksAfterExhaustedAllExhaustedOnly: number | null;
    meanLeaksAfterExhaustedWonExhaustedOnly: number | null;
    meanLeaksAfterExhaustedLostExhaustedOnly: number | null;
    /** 山札が尽きた tick の分布（今のデッキでは 360 で一定のはず。§2） */
    exhaustedTicks: Record<string, number>;
  };
}

const summarizeStage = (stage: StageDefinition, rows: readonly StageRunRow[]): StageCell => {
  const wins = countBy(rows, (r) => r.outcome === 'won');
  const leaksOf = (pred: (r: StageRunRow) => boolean): number | null =>
    meanOf(rows.filter(pred).map((r) => r.leaksAfterExhausted));
  const exhausted = (r: StageRunRow): boolean => r.exhaustedTick !== null;
  const exhaustedTicks: Record<string, number> = {};
  rows.forEach((r) => {
    const key = r.exhaustedTick === null ? 'none' : String(r.exhaustedTick);
    exhaustedTicks[key] = (exhaustedTicks[key] ?? 0) + 1;
  });
  return {
    stageId: stage.id,
    stageName: stage.name,
    tier: stage.tier,
    runs: rows.length,
    wins,
    losses: countBy(rows, (r) => r.outcome === 'lost'),
    timeouts: countBy(rows, (r) => r.outcome === 'playing'),
    winPercent: percentOf(wins, rows.length),
    c4: {
      wonExhaustedNoLeakAfter: countBy(rows, (r) => r.outcome === 'won' && exhausted(r) && r.leaksAfterExhausted === 0),
      wonBeforeExhausted: countBy(rows, (r) => r.outcome === 'won' && !exhausted(r)),
      settledBeforeExhausted: countBy(rows, (r) => !exhausted(r)),
      meanLeaksAfterExhaustedAll: leaksOf(() => true),
      meanLeaksAfterExhaustedWon: leaksOf((r) => r.outcome === 'won'),
      meanLeaksAfterExhaustedLost: leaksOf((r) => r.outcome === 'lost'),
      meanLeaksAfterExhaustedTimeout: leaksOf((r) => r.outcome === 'playing'),
      meanLeaksAfterExhaustedAllExhaustedOnly: leaksOf(exhausted),
      meanLeaksAfterExhaustedWonExhaustedOnly: leaksOf((r) => r.outcome === 'won' && exhausted(r)),
      meanLeaksAfterExhaustedLostExhaustedOnly: leaksOf((r) => r.outcome === 'lost' && exhausted(r)),
      exhaustedTicks,
    },
  };
};

// ---------------------------------------------------------------- 遠征単位のラン

interface ExpeditionRow {
  seed: number;
  outcome: string;
  stagesCleared: number;
  reachedTier3: boolean;
  lifeLeft: number;
  acquired: readonly string[];
  stages: ReadonlyArray<{ stageId: string; won: boolean; ticks: number; lifeLeft: number; leakLifeLost: number }>;
}

const runExpedition = (cards: readonly string[], seed: number): ExpeditionRow => {
  // 獲得の乱数は遠征ごとに作る（§2）
  const rng = createSeededRandom(seed);
  const r = simulateExpedition({
    initialDeck: cards,
    seed,
    strategy: greedyStrategy,
    acquire: randomAcquireOf(() => rng.random()),
    randomFactory: createSeededRandom,
  });
  return {
    seed,
    outcome: r.outcome,
    stagesCleared: r.stagesCleared,
    reachedTier3: r.reachedTier3,
    lifeLeft: r.lifeLeft,
    acquired: r.acquired,
    stages: r.stageOutcomes.map((s) => ({
      stageId: s.stageId, won: s.won, ticks: s.ticks, lifeLeft: s.lifeLeft, leakLifeLost: s.leakLifeLost,
    })),
  };
};

// ---------------------------------------------------------------- ゲート

interface GateResult {
  pass: boolean;
  [key: string]: unknown;
}

/**
 * `C1`: 層平均の勝率が 層1 > 層2 > 層3、かつ隣り合う差がそれぞれ 5 ポイント以上
 *
 * 層の値は2本の勝率の平均（§2）。2本とも同じラン数 N なので、層の勝率＝勝ちの和 ÷ 2N。
 * 差 ≥ 5 ポイント ⇔ (S_上 − S_下) × 100 ≥ 5 × 2N（整数で比べる）。差 ≥ 5 は「>」を含む。
 */
const gateC1 = (cells: readonly StageCell[]): GateResult => {
  const tierOf = (tier: StageTier) => {
    const inTier = cells.filter((c) => c.tier === tier);
    const winsSum = inTier.reduce((a, c) => a + c.wins, 0);
    const runsSum = inTier.reduce((a, c) => a + c.runs, 0);
    const means = inTier.map((c) => c.winPercent ?? 0);
    const timeoutsSum = inTier.reduce((a, c) => a + c.timeouts, 0);
    return { tier, stageIds: inTier.map((c) => c.stageId), winsSum, runsSum, timeoutsSum, meanWinPercent: meanOf(means) };
  };
  const tiers = TIERS.map(tierOf);
  const [t1, t2, t3] = tiers;
  const sameRuns = tiers.every((t) => t.runsSum === tiers[0]?.runsSum);
  const gapOk = (upper: typeof t1, lower: typeof t1): boolean =>
    upper !== undefined && lower !== undefined &&
    (upper.winsSum - lower.winsSum) * 100 >= MIN_GAP_POINTS * upper.runsSum;
  const gap = (upper: typeof t1, lower: typeof t1): number | null =>
    upper?.meanWinPercent == null || lower?.meanWinPercent == null ? null : upper.meanWinPercent - lower.meanWinPercent;
  if (!sameRuns) throw new Error('C1: 層ごとのラン数が揃っていない');
  return {
    pass: gapOk(t1, t2) && gapOk(t2, t3),
    tiers,
    gapTier1MinusTier2Points: gap(t1, t2),
    gapTier2MinusTier3Points: gap(t2, t3),
    thresholdPoints: MIN_GAP_POINTS,
  };
};

/** `C2`: 遠征単位の層3 への到達率が 50％以上 80％以下（両端を含む。整数で比べる） */
const gateC2 = (rows: readonly ExpeditionRow[]): GateResult => {
  const reached = countBy(rows, (r) => r.reachedTier3);
  const n = rows.length;
  return {
    /**
     * 遠征の中で `SIMULATION_MAX_TICKS` に達して勝てなかったステージの件数（打ち切りとみなす）
     * `StageOutcome` は outcome を持たないので ticks で見る。ちょうど 3000 tick で負けたランも含みうる
     */
    stagesAtMaxTicksNotWon: rows.reduce(
      (a, r) => a + countBy(r.stages, (s) => !s.won && s.ticks >= SIMULATION_MAX_TICKS), 0
    ),
    pass: reached * 100 >= C2_MIN_PERCENT * n && reached * 100 <= C2_MAX_PERCENT * n,
    expeditions: n,
    reachedTier3: reached,
    reachedTier3Percent: percentOf(reached, n),
    bandPercent: [C2_MIN_PERCENT, C2_MAX_PERCENT],
  };
};

interface C3StageCell {
  stageId: string;
  runs: number;
  productWins: number;
  productTimeouts: number;
  productWinPercent: number | null;
  counterfactualWins: number;
  counterfactualTimeouts: number;
  counterfactualWinPercent: number | null;
  /** 対の内訳（同じシード・同じ並び） */
  pairs: { bothWon: number; productOnlyWon: number; counterfactualOnlyWon: number; neitherWon: number };
}

/**
 * `C3`: 4ステージの勝率の4本の平均が、反実仮想（装甲・回復なし）より 5 ポイント以上「下がる」
 *
 * 下がる量 ＝ 平均(反実仮想) − 平均(製品)。4本とも同じ N なので
 * ≥ 5 ポイント ⇔ (反実仮想の勝ちの和 − 製品の勝ちの和) × 100 ≥ 5 × 4N（整数で比べる）。
 */
const gateC3 = (cells: readonly C3StageCell[]): GateResult => {
  const productSum = cells.reduce((a, c) => a + c.productWins, 0);
  const cfSum = cells.reduce((a, c) => a + c.counterfactualWins, 0);
  const runsSum = cells.reduce((a, c) => a + c.runs, 0);
  const productMean = meanOf(cells.map((c) => c.productWinPercent ?? 0));
  const cfMean = meanOf(cells.map((c) => c.counterfactualWinPercent ?? 0));
  return {
    pass: (cfSum - productSum) * 100 >= MIN_GAP_POINTS * runsSum,
    productMeanWinPercent: productMean,
    counterfactualMeanWinPercent: cfMean,
    dropPoints: productMean === null || cfMean === null ? null : cfMean - productMean,
    thresholdPoints: MIN_GAP_POINTS,
  };
};

/**
 * `C4`: 層3 の2本それぞれで「勝ち、かつ山札が尽きた後の漏れが 0」の割合（全ランが分母）が 50％以下
 *
 * 分子は**山札が尽きる前に勝ったランも含める**（事前登録 §5.0。尽きていなければ尽きた後の漏れは 0）。
 * Pass/Fail はこの読み（`readingIncludeUnexhausted`）で出し、尽きる前の勝ちを除く読みの値も残す。
 */
const gateC4 = (cells: readonly StageCell[]): GateResult => {
  const tier3 = cells.filter((c) => c.tier === 3);
  return {
    pass: tier3.every((c) => (c.c4.wonExhaustedNoLeakAfter + c.c4.wonBeforeExhausted) * 100 <= C4_MAX_PERCENT * c.runs),
    adoptedReading: 'readingIncludeUnexhausted（事前登録 §5.0）',
    thresholdMaxPercent: C4_MAX_PERCENT,
    stages: tier3.map((c) => {
      const excluding = c.c4.wonExhaustedNoLeakAfter;
      const including = c.c4.wonExhaustedNoLeakAfter + c.c4.wonBeforeExhausted;
      return {
        stageId: c.stageId,
        runs: c.runs,
        timeouts: c.timeouts,
        wonExhaustedNoLeakAfter: excluding,
        wonBeforeExhausted: c.c4.wonBeforeExhausted,
        /** 採らなかった読み（参考） */
        readingExcludeUnexhausted: {
          percent: percentOf(excluding, c.runs),
          wouldPass: excluding * 100 <= C4_MAX_PERCENT * c.runs,
        },
        /** 採った読み（事前登録 §5.0） */
        readingIncludeUnexhausted: {
          percent: percentOf(including, c.runs),
          wouldPass: including * 100 <= C4_MAX_PERCENT * c.runs,
        },
      };
    }),
  };
};

/** `C5`: 層3 の2本それぞれのステージ単位の勝率が 30％以上（整数で比べる） */
const gateC5 = (cells: readonly StageCell[]): GateResult => {
  const tier3 = cells.filter((c) => c.tier === 3);
  return {
    pass: tier3.every((c) => c.wins * 100 >= C5_MIN_PERCENT * c.runs),
    thresholdMinPercent: C5_MIN_PERCENT,
    stages: tier3.map((c) => ({
      stageId: c.stageId, wins: c.wins, runs: c.runs, timeouts: c.timeouts, winPercent: c.winPercent,
    })),
  };
};

// ---------------------------------------------------------------- 判定項目5・6（事前登録 §5・§5.0）

/** 項目5・6 のパーセンタイル（§5） */
const ITEM_PERCENTILE = 0.75;

/** nearest-rank: 昇順に並べた `ceil(p × n)` 番目（1 始まり）。空なら null */
const nearestRank = (values: readonly number[], p: number): { value: number | null; rank: number | null } => {
  if (values.length === 0) return { value: null, rank: null };
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil(p * sorted.length);
  return { value: sorted[rank - 1] ?? null, rank };
};

/**
 * 項目5（無操作の尾）と項目6（最後の1手の残マナ ÷ 総マナ収入）の 75 パーセンタイル
 *
 * 母集団（§5.0）: 製品の腕のステージ単位のラン（両デッキ・6ステージ）。打ち切り（'playing'）は除く。
 * 項目5 = (ticks − lastPlayTick) ÷ ticks（ステージ長＝決着 tick）。一度も出さなかったラン（lastPlayTick=0）は尾＝1 で含める。
 * 項目6 = lastPlayMana ÷ manaIncomeTotal。manaIncomeTotal が 0 のランは除く。
 */
const judgmentItems5And6 = (rows: readonly StageRunRow[]) => {
  const settled = rows.filter((r) => r.outcome !== 'playing');
  const item5Values = settled.map((r) => (r.ticks - r.lastPlayTick) / r.ticks);
  const item6Rows = settled.filter((r) => r.manaIncomeTotal !== 0);
  const item6Values = item6Rows.map((r) => r.lastPlayMana / r.manaIncomeTotal);
  const item5 = nearestRank(item5Values, ITEM_PERCENTILE);
  const item6 = nearestRank(item6Values, ITEM_PERCENTILE);
  return {
    /** 実プレイの後に判定する（実プレイの値がこれを下回ることが予測） */
    pass: null,
    definition: '事前登録 §5・§5.0（nearest-rank・ceil(0.75 × n) 番目）',
    population: {
      runsAll: rows.length,
      excludedTimeouts: rows.length - settled.length,
      neverPlayedIncluded: countBy(settled, (r) => r.lastPlayTick === 0),
      item5N: item5Values.length,
      item6N: item6Values.length,
      item6ExcludedZeroIncome: settled.length - item6Rows.length,
    },
    item5: { percentile75: item5.value, rank: item5.rank, mean: meanOf(item5Values) },
    item6: { percentile75: item6.value, rank: item6.rank, mean: meanOf(item6Values) },
  };
};

// ---------------------------------------------------------------- 書き出し

/** 要約は字下げし、ランごとの生の行は1行1ランにする（ファイルを小さく・差分を読みやすく） */
const serialize = (summary: Record<string, unknown>, rawRuns: Record<string, readonly unknown[]>): string => {
  const head = JSON.stringify(summary, null, 2);
  const rawBlocks = Object.entries(rawRuns).map(([key, rows]) => {
    const lines = rows.map((row) => `      ${JSON.stringify(row)}`).join(',\n');
    return `    ${JSON.stringify(key)}: [\n${lines}\n    ]`;
  });
  return `${head.slice(0, -2)},\n  "rawRuns": {\n${rawBlocks.join(',\n')}\n  }\n}\n`;
};

(isEnabled ? describe : describe.skip)('段階4 の出口ゲート C1〜C5 の測定', () => {
  it('全セルとゲートの値を JSON に書き出す', () => {
    const seedRange = parseSeedRange(process.env.ASHEN_RAMPART_STAGE4_SEEDS);
    const outPath = requireOutPath(process.env.ASHEN_RAMPART_STAGE4_OUT);
    const seeds = seedsOf(seedRange);
    const measuredAt = new Date().toISOString();
    const commit = commitInfo();

    // `C3` の4ステージが製品のデータ（盾衛か癒し手が出る）と一致することを確かめる
    const dataDerivedC3 = STAGES.filter(usesWardenOrMender).map((s) => s.id);
    if (dataDerivedC3.length !== C3_STAGE_IDS.length || !C3_STAGE_IDS.every((id) => dataDerivedC3.includes(id))) {
      throw new Error(`C3 の4ステージが製品のデータと違う: 事前登録 ${C3_STAGE_IDS.join(',')} / データ ${dataDerivedC3.join(',')}`);
    }

    const perDeck: Record<string, unknown> = {};
    const gates: Record<string, Record<string, GateResult>> = {};
    const rawRuns: Record<string, readonly unknown[]> = {};
    /** 判定項目5・6 の母集団（製品の腕のステージ単位のラン・両デッキ・6ステージ） */
    const productStageRuns: StageRunRow[] = [];

    DECK_IDS.forEach((deckId) => {
      const cards = cardsOf(deckId);

      // ステージ単位（製品の敵）
      const stageRows = new Map<string, StageRunRow[]>();
      STAGES.forEach((stage) => {
        const rows = seeds.map((seed) => runStage(stage, cards, seed));
        stageRows.set(stage.id, rows);
        rawRuns[`${deckId}/stage/${stage.id}/product`] = rows;
        productStageRuns.push(...rows);
      });
      const stageCells = STAGES.map((stage) => summarizeStage(stage, stageRows.get(stage.id) ?? []));

      // `C3` の反実仮想（同じシード・同じ並び。装甲と回復を外した敵）
      const c3Cells: C3StageCell[] = C3_STAGE_IDS.map((id) => {
        const stage = stageById(id);
        const product = stageRows.get(id) ?? [];
        const cf = seeds.map((seed) => runStage(stage, cards, seed, WITHOUT_ARMOR_AND_HEAL));
        rawRuns[`${deckId}/stage/${id}/without-armor-and-heal`] = cf;
        const pairs = { bothWon: 0, productOnlyWon: 0, counterfactualOnlyWon: 0, neitherWon: 0 };
        product.forEach((p, i) => {
          const pw = p.outcome === 'won';
          const cw = cf[i]?.outcome === 'won';
          if (cf[i]?.seed !== p.seed) throw new Error(`C3 の対のシードがずれた: ${id} ${p.seed}`);
          if (pw && cw) pairs.bothWon++;
          else if (pw) pairs.productOnlyWon++;
          else if (cw) pairs.counterfactualOnlyWon++;
          else pairs.neitherWon++;
        });
        const productWins = countBy(product, (r) => r.outcome === 'won');
        const cfWins = countBy(cf, (r) => r.outcome === 'won');
        return {
          stageId: id,
          runs: product.length,
          productWins,
          productTimeouts: countBy(product, (r) => r.outcome === 'playing'),
          productWinPercent: percentOf(productWins, product.length),
          counterfactualWins: cfWins,
          counterfactualTimeouts: countBy(cf, (r) => r.outcome === 'playing'),
          counterfactualWinPercent: percentOf(cfWins, cf.length),
          pairs,
        };
      });

      // 遠征単位
      const expeditions = seeds.map((seed) => runExpedition(cards, seed));
      rawRuns[`${deckId}/expedition`] = expeditions;

      const c1 = gateC1(stageCells);
      const c2 = gateC2(expeditions);
      const cleared = countBy(expeditions, (r) => r.outcome === 'cleared');
      perDeck[deckId] = {
        stages: stageCells,
        tierMeans: c1.tiers,
        c3Stages: c3Cells,
        expedition: {
          runs: expeditions.length,
          reachedTier3: c2.reachedTier3,
          reachedTier3Percent: c2.reachedTier3Percent,
          /** 層3 の完走率（遠征の勝ち。§3 の注記・ゲートではない） */
          cleared,
          clearedPercent: percentOf(cleared, expeditions.length),
          failed: countBy(expeditions, (r) => r.outcome === 'failed'),
          running: countBy(expeditions, (r) => r.outcome === 'running'),
        },
      };
      gates[deckId] = {
        C1: c1,
        C2: c2,
        C3: { ...gateC3(c3Cells), stages: c3Cells },
        C4: gateC4(stageCells),
        C5: gateC5(stageCells),
      };
    });

    const summary = {
      design: 'docs/superpowers/specs/2026-12-06-ashen-rampart-iteration7-stage4-design.md',
      seedRange,
      seedCount: seeds.length,
      measuredAt,
      commit: commit.commit,
      commitSource: commit.source,
      workingTreeClean: commit.workingTreeClean,
      strategy: 'greedyStrategy',
      acquire: 'randomAcquireOf(() => createSeededRandom(seed).random())',
      decks: DECK_IDS,
      c3StageIds: C3_STAGE_IDS,
      gates,
      perDeck,
      judgmentItems5And6: judgmentItems5And6(productStageRuns),
      rawRunsNote:
        'ステージ単位のランは exhaustedTick が null なら山札が尽きる前に決着。' +
        'outcome が playing は SIMULATION_MAX_TICKS での打ち切り（勝ちに数えない）',
    };

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, serialize(summary, rawRuns), 'utf8');

    expect(fs.existsSync(outPath)).toBe(true);
  }, TEST_TIMEOUT_MS);
});

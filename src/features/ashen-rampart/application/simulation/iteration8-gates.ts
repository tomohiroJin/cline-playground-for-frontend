/**
 * 灰燼の城壁 - 反復8 の較正ゲート K1〜K5 の評価（設計書 2026-12-17-ashen-rampart-iteration8-design.md §6.2）
 *
 * 純粋な評価関数だけを置く。測定（ランを回す側）は `iteration8-gates.manual.test.ts`。
 *
 * **勝率の比較は整数の交差積で行う**（浮動小数の丸めで境界をずらさない）。
 * 勝率 a/b と c/d の差が P ポイント以上 ⇔ (a×d − c×b) × 100 ≥ P × b × d。
 * セルごとにラン数が違ってもこの形なら崩れない。
 */
import type { StageTempo, StageTier } from '../../domain/expedition/stage-definition';

/** 4つの組（デッキ × 戦略） */
export type ArmId = 'swift-greedy' | 'heavy-ramp' | 'balanced-greedy' | 'balanced-ramp';

/** ステージ単位のセル（ステージ × 組） */
export interface StageCell {
  stageId: string;
  tier: StageTier;
  tempo: StageTempo;
  arm: ArmId;
  wins: number;
  runs: number;
}

/** 遠征単位のセル（遠征の速いステージの本数 × 組。獲得なし） */
export interface ExpeditionCell {
  rushCount: 0 | 1 | 2 | 3;
  arm: ArmId;
  cleared: number;
  runs: number;
}

export interface GateResult {
  pass: boolean;
  /** 値の行。Fail した対象は `[Fail] ` で始まる（Pass した対象は `[Pass] `） */
  details: readonly string[];
}

export interface Iteration8GateReport {
  k1: GateResult;
  k2: GateResult;
  k3: GateResult;
  k4: GateResult;
  k5: GateResult;
}

/** K1: 専門の勝率が相手の組を上回るべきポイント数（以上で Pass） */
export const K1_MIN_GAP_POINTS = 15;
/** K2: 中間型が専門を上回ってよいポイント数（以下で Pass） */
export const K2_MAX_EXCESS_POINTS = 5;
/** K4: 層3 の専門の勝率の帯（％。両端を含む） */
export const K4_MIN_PERCENT = 30;
export const K4_MAX_PERCENT = 80;

const SPECIALIST: Readonly<Record<StageTempo, ArmId>> = { rush: 'swift-greedy', late: 'heavy-ramp' };
const OPPONENT: Readonly<Record<StageTempo, ArmId>> = { rush: 'heavy-ramp', late: 'swift-greedy' };
const ALL_ARMS: readonly ArmId[] = ['swift-greedy', 'heavy-ramp', 'balanced-greedy', 'balanced-ramp'];
const TIERS: readonly StageTier[] = [1, 2, 3];

interface Tally {
  wins: number;
  runs: number;
}

const percentText = (t: Tally): string =>
  t.runs === 0 ? 'n/a' : `${((t.wins / t.runs) * 100).toFixed(1)}%(${t.wins}/${t.runs})`;

/** a の勝率 − b の勝率 ≥ points ポイントか（整数の交差積） */
const gapAtLeast = (a: Tally, b: Tally, points: number): boolean =>
  (a.wins * b.runs - b.wins * a.runs) * 100 >= points * a.runs * b.runs;

/** a の勝率 ≥ b の勝率か（整数の交差積） */
const atLeast = (a: Tally, b: Tally): boolean => a.wins * b.runs >= b.wins * a.runs;

const sumOf = (tallies: readonly Tally[]): Tally => ({
  wins: tallies.reduce((acc, t) => acc + t.wins, 0),
  runs: tallies.reduce((acc, t) => acc + t.runs, 0),
});

const verdict = (ok: boolean): string => (ok ? '[Pass]' : '[Fail]');

/** ステージのセルを引く。無い・重複は測定の欠陥なので例外にする */
const cellOf = (cells: readonly StageCell[], stageId: string, arm: ArmId): StageCell => {
  const found = cells.filter((c) => c.stageId === stageId && c.arm === arm);
  if (found.length !== 1 || !found[0]) {
    throw new Error(`ステージのセルが ${found.length} 件: ${stageId} / ${arm}（1件のはず）`);
  }
  return found[0];
};

const stagesOf = (cells: readonly StageCell[]): readonly StageCell[] => {
  const seen = new Set<string>();
  return cells.filter((c) => (seen.has(c.stageId) ? false : (seen.add(c.stageId), true)));
};

const resultOf = (checks: ReadonlyArray<{ ok: boolean; line: string }>): GateResult => ({
  pass: checks.every((c) => c.ok),
  details: checks.map((c) => `${verdict(c.ok)} ${c.line}`),
});

/** K1: 各ステージで（専門の勝率 − 相手の勝率）≥ 15pt */
const evaluateK1 = (cells: readonly StageCell[]): GateResult =>
  resultOf(
    stagesOf(cells).map((stage) => {
      const own = cellOf(cells, stage.stageId, SPECIALIST[stage.tempo]);
      const other = cellOf(cells, stage.stageId, OPPONENT[stage.tempo]);
      return {
        ok: gapAtLeast(own, other, K1_MIN_GAP_POINTS),
        line: `${stage.stageId}(${stage.tempo}): ${own.arm} ${percentText(own)} − ${other.arm} ${percentText(other)} ≥ ${K1_MIN_GAP_POINTS}pt`,
      };
    })
  );

/** K2: 各ステージで max(中間型2組) − 専門 ≤ 5pt（専門が中間型に負けすぎない） */
const evaluateK2 = (cells: readonly StageCell[]): GateResult =>
  resultOf(
    stagesOf(cells).map((stage) => {
      const own = cellOf(cells, stage.stageId, SPECIALIST[stage.tempo]);
      const balanced = (['balanced-greedy', 'balanced-ramp'] as const).map((arm) => cellOf(cells, stage.stageId, arm));
      // 中間型の最大が専門を 5pt より上回らない ⇔ どちらの中間型も 5pt より上回らない
      const ok = balanced.every((b) => !exceeds(b, own, K2_MAX_EXCESS_POINTS));
      return {
        ok,
        line: `${stage.stageId}(${stage.tempo}): ${own.arm} ${percentText(own)} / ${balanced
          .map((b) => `${b.arm} ${percentText(b)}`)
          .join(' / ')}（中間型の超過 ≤ ${K2_MAX_EXCESS_POINTS}pt）`,
      };
    })
  );

/** a の勝率 − b の勝率 が points ポイントを**超える**か（整数の交差積。K2 は 5pt ちょうどで Pass） */
const exceeds = (a: Tally, b: Tally, points: number): boolean =>
  (a.wins * b.runs - b.wins * a.runs) * 100 > points * a.runs * b.runs;

/** K3: 4組それぞれで、層の平均勝率（勝ちの和 ÷ ランの和）が 層1 ≥ 層2 ≥ 層3 */
const evaluateK3 = (cells: readonly StageCell[]): GateResult =>
  resultOf(
    ALL_ARMS.map((arm) => {
      const tiers = TIERS.map((tier) => sumOf(cells.filter((c) => c.arm === arm && c.tier === tier)));
      const [t1, t2, t3] = tiers;
      const ok = t1 !== undefined && t2 !== undefined && t3 !== undefined &&
        t1.runs > 0 && t2.runs > 0 && t3.runs > 0 && atLeast(t1, t2) && atLeast(t2, t3);
      return { ok, line: `${arm}: ${tiers.map((t, i) => `層${i + 1} ${percentText(t)}`).join(' ≥ ')}` };
    })
  );

/** K4: 層3 の2ステージで、専門の勝率が 30% 以上 80% 以下 */
const evaluateK4 = (cells: readonly StageCell[]): GateResult =>
  resultOf(
    stagesOf(cells)
      .filter((stage) => stage.tier === 3)
      .map((stage) => {
        const own = cellOf(cells, stage.stageId, SPECIALIST[stage.tempo]);
        const ok = own.wins * 100 >= K4_MIN_PERCENT * own.runs && own.wins * 100 <= K4_MAX_PERCENT * own.runs;
        return {
          ok,
          line: `${stage.stageId}(${stage.tempo}): ${own.arm} ${percentText(own)}（${K4_MIN_PERCENT}〜${K4_MAX_PERCENT}%）`,
        };
      })
  );

/** K5: 速いステージ2本以上の遠征で swift-greedy、1本以下で heavy-ramp が、中間型2組以上の踏破率 */
const evaluateK5 = (cells: readonly ExpeditionCell[]): GateResult => {
  const pooled = (arm: ArmId, inGroup: (rushCount: number) => boolean): Tally =>
    sumOf(cells.filter((c) => c.arm === arm && inGroup(c.rushCount)).map((c) => ({ wins: c.cleared, runs: c.runs })));
  const groups = [
    { label: '速い2本以上', specialist: 'swift-greedy' as const, inGroup: (n: number) => n >= 2 },
    { label: '速い1本以下', specialist: 'heavy-ramp' as const, inGroup: (n: number) => n <= 1 },
  ];
  return resultOf(
    groups.map(({ label, specialist, inGroup }) => {
      const own = pooled(specialist, inGroup);
      const balanced = (['balanced-greedy', 'balanced-ramp'] as const).map((arm) => ({ arm, tally: pooled(arm, inGroup) }));
      const ok = own.runs > 0 && balanced.every((b) => b.tally.runs > 0 && atLeast(own, b.tally));
      return {
        ok,
        line: `${label}: ${specialist} ${percentText(own)} ≥ ${balanced
          .map((b) => `${b.arm} ${percentText(b.tally)}`)
          .join(' / ')}`,
      };
    })
  );
};

const EXPECTED_STAGE_COUNT = 6;
const EXPECTED_TIER3_STAGE_COUNT = 2;

/**
 * 入力の形を確かめる。欠けた入力を黙って Pass させない（ゲートは判定の道具なので）
 *
 * ステージは 6 本・各 4 組・層3 は 2 本。ステージのセルの重複は `cellOf` が、
 * 組の欠けは各ゲートの `cellOf` が例外にする。ここでは「ステージごと欠けた」ケースを塞ぐ。
 */
const assertInputShape = (stageCells: readonly StageCell[], expeditionCells: readonly ExpeditionCell[]): void => {
  const stages = stagesOf(stageCells);
  if (stages.length !== EXPECTED_STAGE_COUNT) {
    throw new Error(`ステージが ${stages.length} 本（${EXPECTED_STAGE_COUNT} 本のはず）: ${stages.map((s) => s.stageId).join(',')}`);
  }
  const tier3 = stages.filter((s) => s.tier === 3);
  if (tier3.length !== EXPECTED_TIER3_STAGE_COUNT) {
    throw new Error(`層3 のステージが ${tier3.length} 本（${EXPECTED_TIER3_STAGE_COUNT} 本のはず）`);
  }
  stages.forEach((stage) => ALL_ARMS.forEach((arm) => cellOf(stageCells, stage.stageId, arm)));
  const seen = new Set<string>();
  expeditionCells.forEach((c) => {
    const key = `${c.rushCount}|${c.arm}`;
    if (seen.has(key)) throw new Error(`遠征のセルが重複: rushCount=${c.rushCount} / ${c.arm}`);
    seen.add(key);
  });
};

/** K1〜K5 をまとめて評価する */
export const evaluateIteration8Gates = (
  stageCells: readonly StageCell[],
  expeditionCells: readonly ExpeditionCell[]
): Iteration8GateReport => {
  assertInputShape(stageCells, expeditionCells);
  return {
    k1: evaluateK1(stageCells),
    k2: evaluateK2(stageCells),
    k3: evaluateK3(stageCells),
    k4: evaluateK4(stageCells),
    k5: evaluateK5(expeditionCells),
  };
};

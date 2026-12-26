import type { RuntimeStageConfig } from './types';
import { ROWS, LANES, CALM_THRESHOLD_RATIO, CALM_SPEED_FACTOR, CYCLE_TAIL_STEPS } from './game-config';
import type { RngApi } from './rng';

/** サイクルのタイミング計算結果 */
export interface CycleTiming {
  /** アニメーション全体の所要時間(ms) */
  totalDur: number;
  /** 1ステップ（1行）あたりの時間(ms) */
  step: number;
}

/** 「SAFE?」を出す確率。落ちてくる場合と消える場合を合わせた値 */
const FAKE_CHANCE = 0.3;

/** calcCycleTiming のパラメータ */
export interface CycleTimingParams {
  cfg: RuntimeStageConfig;
  /** ワープモディファイア値 */
  wm: number;
  speedMod: number;
  slowMod: number;
  cycle: number;
}

/**
 * サイクルのアニメーション速度を計算する純粋関数
 *
 * _calm モードでは終盤（サイクルが全体の70%超）に加速する。
 */
export function calcCycleTiming(params: CycleTimingParams): CycleTiming {
  const { cfg, wm, speedMod, slowMod, cycle } = params;
  // _calm モードの終盤加速
  const calmMultiplier = cfg._calm && cycle > cfg.cy * CALM_THRESHOLD_RATIO ? CALM_SPEED_FACTOR : 1;
  const totalDur =
    cfg.spd * (1 + wm + speedMod) * (1 + slowMod) * calmMultiplier;
  const step = totalDur / (ROWS + CYCLE_TAIL_STEPS);
  return { totalDur, step };
}

/** 「SAFE?」の表示。落ちてくる場合と、消える場合がある */
export interface FakeSign {
  /** 表示するレーン */
  lane: number;
  /** 本当に落ちてくるか */
  falls: boolean;
}

/**
 * 「SAFE?」を出すレーンを選ぶ。出さないサイクルでは null を返す
 *
 * 落ちてくる側だけだと「SAFE? は危険」と覚えれば済むので、安全なレーンにも半々で出す。
 */
export function pickFakeSign(
  cfg: RuntimeStageConfig,
  obstacles: readonly number[],
  rng: RngApi,
): FakeSign | null {
  if (!cfg.fk || !rng.chance(FAKE_CHANCE)) return null;
  const falls = rng.chance(0.5);
  const lanes = falls ? obstacles : LANES.filter(l => !obstacles.includes(l));
  return lanes.length > 0 ? { lane: rng.pick(lanes), falls } : null;
}

/** 正体が分かる最初の行 */
const FAKE_REVEAL_ROW = 4;
/** 予告が短いレーンで、「SAFE?」を見せておく行数 */
const FAKE_MIN_ROWS = 2;
/** どのレーンでも、この行からは正体を見せる */
const FAKE_LAST_REVEAL_ROW = ROWS - 2;

/** 「SAFE?」の正体（落ちてくるか、消えるか）が画面で分かる行まで来たか */
export function isFakeRevealed(row: number, forecastRow: number): boolean {
  return row >= Math.min(Math.max(FAKE_REVEAL_ROW, forecastRow + FAKE_MIN_ROWS), FAKE_LAST_REVEAL_ROW);
}

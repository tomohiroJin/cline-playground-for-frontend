// カード効果計算（純粋関数・副作用なし）

import type { CardEffect, SpecialType } from './types';
import type { Point } from '../shared/types';
import { SPECIAL_EFFECT } from './constants';

/** 数値型のカード効果フィールド */
export type NumericCardField =
  | 'speedMultiplier'
  | 'accelMultiplier'
  | 'turnMultiplier'
  | 'driftBoostMultiplier'
  | 'wallDamageMultiplier'
  | 'heatGainMultiplier'
  | 'shieldCount'
  | 'duration';

/** カード効果配列から指定フィールドの乗算値を計算（デフォルト 1） */
export const getCardMultiplier = (
  cards: readonly CardEffect[],
  field: NumericCardField,
): number =>
  cards.reduce((acc, c) => acc * (c[field] ?? 1), 1);

/** カードの効果を決める、いまの状況 */
export interface CardSituation {
  /** カードを使ってからの経過時間（秒）。duration を持つ効果の期限に使う */
  readonly elapsedSec: number;
  /** 相手のすぐ後ろを走っているか */
  readonly slipstreaming: boolean;
}

/** 自分が相手のすぐ後ろ（スリップストリームの範囲）にいるか */
export const isSlipstreaming = (self: Point, rival: Point & { readonly angle: number }): boolean => {
  const dx = self.x - rival.x;
  const dy = self.y - rival.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0 || dist >= SPECIAL_EFFECT.SLIPSTREAM_DIST) return false;
  // 相手の進む向きと、相手から見た自分の向きがほぼ逆なら後方
  const alignment = (dx * Math.cos(rival.angle) + dy * Math.sin(rival.angle)) / dist;
  return alignment <= -Math.cos(SPECIAL_EFFECT.SLIPSTREAM_HALF_ANGLE);
};

/** いまの状況で働いている効果だけを残す */
const selectWorkingEffects = (
  cards: readonly CardEffect[],
  { elapsedSec, slipstreaming }: CardSituation,
): CardEffect[] =>
  cards.filter(c =>
    (c.duration === undefined || elapsedSec < c.duration) &&
    (c.specialType !== 'slipstream' || slipstreaming));

/** 全カード効果の乗算値を一括計算 */
export interface ComputedCardEffects {
  readonly speedMul: number;
  readonly accelMul: number;
  readonly turnMul: number;
  readonly driftBoostMul: number;
  readonly heatGainMul: number;
  readonly wallDamageMul: number;
  /** ドリフトを始められる最低速度の倍率 */
  readonly driftMinSpeedMul: number;
  /** ドリフトで曲がっている間の減速の倍率 */
  readonly driftDecelMul: number;
  /** 壁に当たったあとに加速するか */
  readonly recoveryBoost: boolean;
}

export const computeAllCardEffects = (
  cards: readonly CardEffect[],
  situation: CardSituation = { elapsedSec: 0, slipstreaming: false },
): ComputedCardEffects => {
  const working = selectWorkingEffects(cards, situation);
  const has = (type: SpecialType): boolean => working.some(c => c.specialType === type);
  return {
    speedMul: getCardMultiplier(working, 'speedMultiplier'),
    accelMul: getCardMultiplier(working, 'accelMultiplier'),
    turnMul: getCardMultiplier(working, 'turnMultiplier'),
    driftBoostMul: getCardMultiplier(working, 'driftBoostMultiplier'),
    heatGainMul: getCardMultiplier(working, 'heatGainMultiplier'),
    wallDamageMul: getCardMultiplier(working, 'wallDamageMultiplier'),
    driftMinSpeedMul: has('drift_master') ? SPECIAL_EFFECT.DRIFT_MASTER_MIN_SPEED_MUL : 1,
    driftDecelMul: has('aero') ? SPECIAL_EFFECT.AERO_DECEL_MUL : 1,
    recoveryBoost: has('recovery_boost'),
  };
};

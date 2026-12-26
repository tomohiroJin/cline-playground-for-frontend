/**
 * 迷宮の残響 - PressureService（残響圧サービス）
 *
 * 残響圧を「実効難易度」に畳む純粋関数群。戦闘系のシグネチャを変えずに
 * 圧によるエスカレーションを難易度の後段として適用する。
 */
import { clamp } from '../../../../shared/utils/math-utils';
import { PRESSURE_MAX, DMG_MULT_PER_LEVEL, SECOND_LIFE_SLEEPS_FROM_PRESSURE, SWING_FROM_PRESSURE, SWING_RANGE, UNLOCK_RETENTION } from '../constants/escalation-defs';
import type { DifficultyDef, DifficultyModifiers } from '../models/difficulty';
import { FX_BOOL, FX_MULT } from '../models/unlock';
import type { FxBoolKey, FxMultKey, FxState } from '../models/unlock';
import type { RandomSource } from '../events/random';

export { PRESSURE_MAX };

/** 残響圧によるエスカレーション増分を求める（圧0なら全項目0） */
export const escalationFromPressure = (pressure: number): DifficultyModifiers => {
  const p = Math.max(0, pressure);
  if (p === 0) {
    return {
      hpMod: 0,
      mnMod: 0,
      drainMod: 0,
      dmgMult: 0,
    };
  }
  const halfSteps = Math.floor(p / 2);
  const drainSteps = Math.floor(p / 3);
  return {
    hpMod: (-halfSteps * 2) || 0,
    mnMod: (-halfSteps * 2) || 0,
    drainMod: (-drainSteps) || 0,
    dmgMult: Number((DMG_MULT_PER_LEVEL * p).toFixed(2)),
  };
};

/**
 * 残響圧を難易度に畳んだ実効難易度を返す。
 * modifiers にエスカレーションを加算する。id/name/rewards 等は基底のまま。
 */
export const applyPressureToDifficulty = (diff: DifficultyDef, pressure: number): DifficultyDef => {
  if (pressure <= 0) return diff;
  const e = escalationFromPressure(pressure);
  return {
    ...diff,
    modifiers: {
      hpMod: diff.modifiers.hpMod + e.hpMod,
      mnMod: diff.modifiers.mnMod + e.mnMod,
      drainMod: diff.modifiers.drainMod + e.drainMod,
      dmgMult: Number((diff.modifiers.dmgMult + e.dmgMult).toFixed(2)),
    },
  };
};

/** echoDepth から選択可能な最大残響圧を求める（0..PRESSURE_MAX にクランプ） */
export const maxSelectablePressure = (echoDepth: number): number =>
  clamp(echoDepth, 0, PRESSURE_MAX);

/** 圧の下で、知見の数値効果が残る割合（0..1） */
export const unlockRetention = (pressure: number): number =>
  UNLOCK_RETENTION[clamp(pressure, 0, PRESSURE_MAX)];

/**
 * 高い残響圧で鈍った知見の効果を返す。
 * 加算と倍率が弱まり、判定の緩和や無効化などの「できること」は残る。ただし「二度目の命」は最大の圧で働かなくなる。
 * 継承（レガシー）の効果は鈍らせないので、畳む前に使う。
 */
export const dullUnlocks = (fx: FxState, pressure: number): FxState => {
  const rate = unlockRetention(pressure);
  if (rate === 1) return fx;
  const dulled = Object.entries(fx).map(([key, value]) => {
    if (FX_BOOL.has(key as FxBoolKey)) return [key, value];
    return FX_MULT.has(key as FxMultKey)
      ? [key, 1 + (value - 1) * rate]
      : [key, Math.round(value * rate)];
  });
  const result = Object.fromEntries(dulled) as FxState;
  return pressure >= SECOND_LIFE_SLEEPS_FROM_PRESSURE ? { ...result, secondLife: false } : result;
};

/** 損失の揺らぎを1回分決める。揺らがない圧では乱数を使わず 1 を返す */
export const rollDamageSwing = (pressure: number, rng: RandomSource): number =>
  pressure < SWING_FROM_PRESSURE ? 1 : 1 - SWING_RANGE + 2 * SWING_RANGE * rng.random();

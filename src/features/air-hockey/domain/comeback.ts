/**
 * 負けている側への補正（カムバック）を含む、マレットとゴールの大きさ
 */
import type { GameConstants } from './constants';
import { isEffectActive } from './items';
import type { EffectState, EffectTarget, GameEffects } from './types';

type Scores = { p: number; c: number };

/** ゴールの幅（2点以上負けている側のゴールは狭くなる） */
export const getGoalSize = (
  baseGoalSize: number,
  side: 'player' | 'cpu',
  scores: Scores,
  consts: GameConstants
): number => {
  const deficit = side === 'player' ? scores.c - scores.p : scores.p - scores.c;
  return deficit >= consts.COMEBACK.THRESHOLD ? baseGoalSize * (1 - consts.COMEBACK.GOAL_REDUCTION) : baseGoalSize;
};

/** 横の位置がゴールの幅に入っているか */
export const isWithinGoal = (x: number, goalSize: number, consts: GameConstants): boolean => {
  const center = consts.CANVAS.WIDTH / 2;
  return x > center - goalSize / 2 && x < center + goalSize / 2;
};

/** 描画と、マレットとパックの重なりの解消に使う倍率 */
export const getMalletScale = (
  effects: GameEffects,
  side: EffectTarget,
  scores: Scores,
  now: number,
  consts: GameConstants
): number => {
  let scale = consts.RULES.MALLET_SCALE;
  const effect = effects[side];
  if (!effect) return scale;
  if (isEffectActive(effect.big, now)) scale *= effect.big.scale;
  const deficit = side === 'player' ? scores.c - scores.p : scores.p - scores.c;
  if (deficit >= consts.COMEBACK.THRESHOLD) scale *= 1 + consts.COMEBACK.MALLET_BONUS;
  return scale;
};

/**
 * 衝突の判定に使うマレットの半径
 *
 * getMalletScale と違い、2v2 の味方（ally）の点差もプレイヤーのチームとして数える
 */
export const getCollisionMalletRadius = (
  effect: EffectState,
  isPlayerTeam: boolean,
  scores: Scores,
  now: number,
  consts: GameConstants
): number => {
  const bigScale = isEffectActive(effect.big, now) ? effect.big.scale : 1;
  const deficit = isPlayerTeam ? scores.c - scores.p : scores.p - scores.c;
  const comebackScale = deficit >= consts.COMEBACK.THRESHOLD ? 1 + consts.COMEBACK.MALLET_BONUS : 1;
  return consts.SIZES.MALLET * consts.RULES.MALLET_SCALE * bigScale * comebackScale;
};

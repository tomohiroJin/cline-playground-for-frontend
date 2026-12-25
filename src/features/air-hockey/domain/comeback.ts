/**
 * 負けている側への補正（カムバック）を含む、マレットとゴールの大きさ
 */
import type { GameConstants } from './constants';
import { isEffectActive } from './items';
import type { EffectState } from './types';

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

/** マレットの大きさの倍率（2v2 では、味方の2人とも自分のチームの点差で数える） */
export const getMalletScale = (
  effect: EffectState,
  isPlayerTeam: boolean,
  scores: Scores,
  now: number,
  consts: GameConstants
): number => {
  const bigScale = isEffectActive(effect.big, now) ? effect.big.scale : 1;
  const deficit = isPlayerTeam ? scores.c - scores.p : scores.p - scores.c;
  const comebackScale = deficit >= consts.COMEBACK.THRESHOLD ? 1 + consts.COMEBACK.MALLET_BONUS : 1;
  return consts.RULES.MALLET_SCALE * bigScale * comebackScale;
};

import { RAMP_TYPE } from '../constants';
import { Obstacle, Ramp } from '../types';

/** ランプを生成する */
export const createRamp = (
  dir: Ramp['dir'],
  obs: Obstacle[],
  type: (typeof RAMP_TYPE)[keyof typeof RAMP_TYPE],
  isGoal: boolean
): Ramp => ({
  dir,
  obs,
  type,
  isGoal,
});

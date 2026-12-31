/** 捕まった理由を見分ける。結果画面で「次に試すこと」を1行出すために使う */
import type { Enemy, GameState, HitCause } from '../types';
import { distance } from '../../../../shared/utils/math-utils';
import { GAME_BALANCE } from '../constants';
import { isInHideSpot } from './hide-spot';

/** 隠れゲージが尽きたとみなす残り */
const EXHAUSTED_ENERGY = 12;

const findChaserCause = (g: GameState, e: Enemy): HitCause => {
  const { x, y } = g.player;
  const inspect = e.keyCall?.inspect;
  if (inspect && distance(inspect.x, inspect.y, x, y) <= GAME_BALANCE.hiding.SPOT_RADIUS) return 'inspected';
  if (g.hiding) return e.aiState === 'chase' ? 'seenHiding' : 'grazed';
  if (g.energy <= EXHAUSTED_ENERGY && isInHideSpot(g.hideSpots, x, y)) return 'exhausted';
  if (g.escaping) return 'escape';
  return e.keyCall ? 'keyNoise' : 'chased';
};

export const findHitCause = (g: GameState, e: Enemy): HitCause =>
  e.type === 'chaser' ? findChaserCause(g, e) : e.type;

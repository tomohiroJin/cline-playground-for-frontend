import { physics } from '../../domain/services/physics-service';
import type { EffectState, InputState, Player, Ramp } from '../../domain/types';

/** 移動の前提になる、そのフレームの状況 */
export interface MoveContext {
  readonly input: InputState;
  readonly speed: number;
  readonly effect: EffectState;
  readonly ramps: Ramp[];
  readonly screenWidth: number;
}

/** 1フレーム分の移動の結果 */
export interface MoveResult {
  readonly player: Player;
  readonly didJump: boolean;
  readonly changedRamp: boolean;
  readonly reachedGoal: boolean;
}

/** 移動・ジャンプ・坂の乗り換えを1フレーム進める */
export const movePlayer = (prev: Player, ramp: Ramp, context: MoveContext): MoveResult => {
  const { input, speed, effect, ramps, screenWidth } = context;
  const moved = physics.applyMovement(prev, input, speed, ramp.dir);
  const { player, didJump } = physics.applyJump(moved, input, effect.type, effect.timer);
  const transition = physics.checkTransition(player, ramps, screenWidth);
  return {
    player: transition.player,
    didJump,
    changedRamp: transition.transitioned,
    reachedGoal: transition.isGoal === true,
  };
};

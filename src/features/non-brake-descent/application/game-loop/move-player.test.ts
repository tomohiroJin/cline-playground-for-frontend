import { CONFIG } from '../../domain/config';
import { buildPlayer, buildRamp } from '../../__tests__/helpers/test-factories';
import { movePlayer } from './move-player';
import type { MoveContext } from './move-player';

const ramps = [buildRamp({ dir: 1 }), buildRamp({ dir: -1 })];
const context: MoveContext = {
  input: { left: false, right: false, accel: false, jump: false, jumpPressed: false },
  speed: CONFIG.speed.min,
  effect: { type: undefined, timer: 0 },
  ramps,
  screenWidth: CONFIG.screen.width,
};

describe('movePlayer', () => {
  it('坂の途中では、同じ坂を進むこと', () => {
    const result = movePlayer(buildPlayer({ x: 100, ramp: 0 }), ramps[0], context);
    expect(result).toMatchObject({ didJump: false, changedRamp: false, reachedGoal: false });
    expect(result.player.ramp).toBe(0);
    expect(result.player.x).toBeGreaterThan(100);
  });

  it('坂の端に着くと、次の坂へ移ること', () => {
    const result = movePlayer(buildPlayer({ x: CONFIG.screen.width - 31, ramp: 0 }), ramps[0], context);
    expect(result).toMatchObject({ changedRamp: true, reachedGoal: false });
    expect(result.player.ramp).toBe(1);
  });

  it('最後の坂の端に着くと、ゴールになること', () => {
    const result = movePlayer(buildPlayer({ x: 31, ramp: 1 }), ramps[1], context);
    expect(result).toMatchObject({ changedRamp: false, reachedGoal: true });
  });
});

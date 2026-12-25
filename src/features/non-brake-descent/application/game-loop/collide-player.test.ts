import { CONFIG } from '../../domain/config';
import { OBSTACLE_TYPE, SPEED_RANK } from '../../domain/constants';
import { geometryDomain } from '../../domain/services/geometry-service';
import { buildObstacle, buildPlayer, buildRamp } from '../../__tests__/helpers/test-factories';
import { collidePlayer } from './collide-player';
import type { CollideContext } from './collide-player';

const WIDTH = CONFIG.screen.width;

const createCallbacks = () => ({
  onDie: jest.fn(),
  onScore: jest.fn(),
  onEffect: jest.fn(),
  onEnemyKill: jest.fn(),
  onBounce: jest.fn(),
  onNearMiss: jest.fn(),
});

const createContext = (overrides?: Partial<CollideContext>): CollideContext => ({
  rank: SPEED_RANK.LOW,
  godMode: false,
  frame: 0,
  screenWidth: WIDTH,
  passedObstacles: new Set(),
  ...overrides,
});

describe('collidePlayer', () => {
  it('岩に当たると死に、その先の障害物は処理しないこと', () => {
    const rock = buildObstacle({ t: OBSTACLE_TYPE.ROCK, pos: 0.5 });
    const coin = buildObstacle({ t: OBSTACLE_TYPE.SCORE, pos: 0.5 });
    const ramp = buildRamp({ obs: [rock, coin] });
    const callbacks = createCallbacks();
    const x = geometryDomain.getObstacleX(rock, ramp, WIDTH);

    expect(collidePlayer(buildPlayer({ x }), ramp, createContext(), callbacks)).toBeUndefined();
    expect(callbacks.onDie).toHaveBeenCalledWith('rock');
    expect(callbacks.onScore).not.toHaveBeenCalled();
  });

  it('同じ障害物とのすれ違いは1回だけ数えること', () => {
    const ramp = buildRamp({ obs: [buildObstacle({ t: OBSTACLE_TYPE.ROCK, pos: 0.5 })] });
    const player = buildPlayer({ x: geometryDomain.getObstacleX(ramp.obs[0], ramp, WIDTH) - 30 });
    const context = createContext();
    const callbacks = createCallbacks();

    collidePlayer(player, ramp, context, callbacks);
    collidePlayer(player, ramp, context, callbacks);
    expect(callbacks.onNearMiss).toHaveBeenCalledTimes(1);
  });

  it('遅いときに敵へ当たると、跳ね返ったプレイヤーを返すこと', () => {
    const ramp = buildRamp({ obs: [buildObstacle({ t: OBSTACLE_TYPE.ENEMY_V, pos: 0.5 })] });
    const player = buildPlayer({ x: geometryDomain.getObstacleX(ramp.obs[0], ramp, WIDTH) - 5 });
    const callbacks = createCallbacks();

    const result = collidePlayer(player, ramp, createContext(), callbacks);
    expect(result?.vx).toBe(-CONFIG.combat.bounceSpeed);
    expect(callbacks.onBounce).toHaveBeenCalledTimes(1);
  });

  it('中くらいの速さで敵を倒すと、横の速さが弱まって反転すること', () => {
    const ramp = buildRamp({ obs: [buildObstacle({ t: OBSTACLE_TYPE.ENEMY_V, pos: 0.5 })] });
    const player = buildPlayer({ x: geometryDomain.getObstacleX(ramp.obs[0], ramp, WIDTH), vx: 2 });
    const callbacks = createCallbacks();

    const result = collidePlayer(player, ramp, createContext({ rank: SPEED_RANK.MID }), callbacks);
    expect(result?.vx).toBeCloseTo(-2 * CONFIG.combat.bounceMultiplier);
    expect(callbacks.onEnemyKill).toHaveBeenCalledTimes(1);
  });
});

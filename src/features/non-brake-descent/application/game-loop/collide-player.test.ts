import { CONFIG } from '../../domain/config';
import { OBSTACLE_TYPE, SPEED_RANK } from '../../domain/constants';
import { geometryDomain } from '../../domain/services/geometry-service';
import { buildObstacle, buildPlayer, buildRamp } from '../../__tests__/helpers/test-factories';
import type { Obstacle, SpeedRankValue } from '../../domain/types';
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
    const ramp = buildRamp({ obs: [buildObstacle({ t: OBSTACLE_TYPE.ENEMY, pos: 0.5 })] });
    const player = buildPlayer({ x: geometryDomain.getObstacleX(ramp.obs[0], ramp, WIDTH) - 5 });
    const callbacks = createCallbacks();

    const result = collidePlayer(player, ramp, createContext(), callbacks);
    expect(result?.vx).toBe(-CONFIG.combat.bounceSpeed);
    expect(callbacks.onBounce).toHaveBeenCalledTimes(1);
  });

  it('中くらいの速さで敵を倒すと、横の速さが弱まって反転すること', () => {
    const ramp = buildRamp({ obs: [buildObstacle({ t: OBSTACLE_TYPE.ENEMY, pos: 0.5 })] });
    const player = buildPlayer({ x: geometryDomain.getObstacleX(ramp.obs[0], ramp, WIDTH), vx: 2 });
    const callbacks = createCallbacks();

    const result = collidePlayer(player, ramp, createContext({ rank: SPEED_RANK.MID }), callbacks);
    expect(result?.vx).toBeCloseTo(-2 * CONFIG.combat.bounceMultiplier);
    expect(callbacks.onEnemyKill).toHaveBeenCalledTimes(1);
  });

  /** 跳んで頂点にいる・地上にいるプレイヤーで、障害物の真上／真下を通った結果 */
  const passThrough = (t: Obstacle['t'], y: number, rank: SpeedRankValue) => {
    const ramp = buildRamp({ obs: [buildObstacle({ t, pos: 0.5 })] });
    const x = geometryDomain.getObstacleX(ramp.obs[0], ramp, WIDTH);
    const callbacks = createCallbacks();
    collidePlayer(buildPlayer({ x, y, jumping: y < 0 }), ramp, createContext({ rank }), callbacks);
    return callbacks;
  };

  it.each([
    ['歩く敵は、跳べば越えられる', OBSTACLE_TYPE.ENEMY, -60, false],
    ['歩く敵は、地上では当たる', OBSTACLE_TYPE.ENEMY, 0, true],
    ['飛ぶ敵は、跳ぶと当たる', OBSTACLE_TYPE.ENEMY_V, -60, true],
    ['飛ぶ敵は、地上ではくぐれる', OBSTACLE_TYPE.ENEMY_V, 0, false],
  ])('%s こと', (_name, type, y, dies) => {
    expect(passThrough(type, y, SPEED_RANK.HIGH).onDie).toHaveBeenCalledTimes(dies ? 1 : 0);
  });

  it('飛ぶ敵へ中くらいの速さで跳ぶと、倒せること', () => {
    expect(passThrough(OBSTACLE_TYPE.ENEMY_V, -30, SPEED_RANK.MID).onEnemyKill).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['LOW の小さい穴', OBSTACLE_TYPE.HOLE_S, SPEED_RANK.LOW, 1],
    ['MID の小さい穴', OBSTACLE_TYPE.HOLE_S, SPEED_RANK.MID, 0],
    ['HIGH の小さい穴', OBSTACLE_TYPE.HOLE_S, SPEED_RANK.HIGH, 0],
    ['MID で倒せる敵', OBSTACLE_TYPE.ENEMY, SPEED_RANK.MID, 0],
    ['HIGH の歩く敵', OBSTACLE_TYPE.ENEMY, SPEED_RANK.HIGH, 1],
    ['HIGH で下をくぐる飛ぶ敵', OBSTACLE_TYPE.ENEMY_V, SPEED_RANK.HIGH, 0],
    ['HIGH の岩', OBSTACLE_TYPE.ROCK, SPEED_RANK.HIGH, 1],
  ])('ニアミスは危険だったものだけ: %s のそばを地上で通る', (_name, type, rank, count) => {
    const ramp = buildRamp({ obs: [buildObstacle({ t: type, pos: 0.5 })] });
    const context = createContext({ rank });
    const callbacks = createCallbacks();
    // 当たりの範囲に入る手前（ニアミスの範囲）から順に進める
    const start = geometryDomain.getObstacleX(ramp.obs[0], ramp, WIDTH) - 50;
    for (let x = start; x < start + 25; x += 2) collidePlayer(buildPlayer({ x }), ramp, context, callbacks);
    expect(callbacks.onNearMiss).toHaveBeenCalledTimes(count);
  });
});

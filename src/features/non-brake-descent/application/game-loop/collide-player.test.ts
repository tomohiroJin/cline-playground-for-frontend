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
  nearObstacles: new Set(),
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

  describe('ニアミス', () => {
    /** 障害物の手前から奥まで進める。手前の指定した距離まで地上を走り、そこから跳ぶ（跳ばないときは undefined） */
    const passBy = (t: Obstacle['t'], rank: SpeedRankValue, jumpAt: number | undefined, from = -60, to = 60) => {
      const ramp = buildRamp({ obs: [buildObstacle({ t, pos: 0.5 })] });
      const ox = geometryDomain.getObstacleX(ramp.obs[0], ramp, WIDTH);
      const context = createContext({ rank });
      const callbacks = createCallbacks();
      for (let dx = from; dx <= to; dx += 2) {
        const jumping = jumpAt !== undefined && dx >= -jumpAt;
        if (!collidePlayer(buildPlayer({ x: ox + dx, y: jumping ? -60 : 0, jumping }), ramp, context, callbacks)) break;
      }
      return callbacks;
    };

    it('近づいただけでは加点せず、そのまま当たっても加点しないこと', () => {
      expect(passBy(OBSTACLE_TYPE.ROCK, SPEED_RANK.LOW, undefined, -60, -24).onNearMiss).not.toHaveBeenCalled();
      const callbacks = passBy(OBSTACLE_TYPE.ROCK, SPEED_RANK.LOW, undefined);
      expect(callbacks.onDie).toHaveBeenCalledWith('rock');
      expect(callbacks.onNearMiss).not.toHaveBeenCalled();
    });

    it('ぎりぎりで跳んで通り過ぎると、1回だけ加点すること', () => {
      expect(passBy(OBSTACLE_TYPE.ROCK, SPEED_RANK.LOW, 28).onNearMiss).toHaveBeenCalledTimes(1);
    });

    it('余裕を持って跳び越えたときは、加点しないこと', () => {
      expect(passBy(OBSTACLE_TYPE.ROCK, SPEED_RANK.LOW, 50).onNearMiss).not.toHaveBeenCalled();
    });

    it('遅いときに敵へ触れて弾かれたら、通り過ぎても加点しないこと', () => {
      const callbacks = passBy(OBSTACLE_TYPE.ENEMY, SPEED_RANK.LOW, undefined);
      expect(callbacks.onBounce).toHaveBeenCalled();
      expect(callbacks.onNearMiss).not.toHaveBeenCalled();
    });

    it.each([
      ['LOW の小さい穴', OBSTACLE_TYPE.HOLE_S, SPEED_RANK.LOW, 28, 1],
      ['MID の小さい穴', OBSTACLE_TYPE.HOLE_S, SPEED_RANK.MID, 28, 0],
      ['HIGH の小さい穴', OBSTACLE_TYPE.HOLE_S, SPEED_RANK.HIGH, 28, 0],
      ['MID で倒せる敵', OBSTACLE_TYPE.ENEMY, SPEED_RANK.MID, 28, 0],
      ['HIGH の歩く敵', OBSTACLE_TYPE.ENEMY, SPEED_RANK.HIGH, 28, 1],
      ['HIGH で下をくぐる飛ぶ敵', OBSTACLE_TYPE.ENEMY_V, SPEED_RANK.HIGH, undefined, 0],
      ['HIGH の岩', OBSTACLE_TYPE.ROCK, SPEED_RANK.HIGH, 28, 1],
    ])('危険だったものだけ加点する: %s のそばを通る', (_name, type, rank, jumpAt, count) => {
      expect(passBy(type, rank, jumpAt).onNearMiss).toHaveBeenCalledTimes(count);
    });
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
});

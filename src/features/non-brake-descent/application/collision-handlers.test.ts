import { buildCollisionCheckResult, buildObstacle } from '../__tests__/helpers/test-factories';
import { Config } from '../domain/config';
import { ObstacleType, SpeedRank } from '../domain/constants';
import type { Obstacle, SpeedRankValue } from '../domain/types';
import { createCollisionHandlers } from './collision-handlers';

const GROUND_HIT = buildCollisionCheckResult({ ground: true, hit: true, dist: 10 });
const AIR_HIT = buildCollisionCheckResult({ air: true, hit: true, dist: 10 });
const NO_HIT = buildCollisionCheckResult();
const OBSTACLE_X = 200;
const ALL_RANKS = [SpeedRank.LOW, SpeedRank.MID, SpeedRank.HIGH];

type CollideOptions = {
  rank?: SpeedRankValue;
  godMode?: boolean;
  collision?: typeof GROUND_HIT;
  playerX?: number;
};

/** 指定した種類の障害物に当たったときの結果とコールバックの呼び出しを返す */
const collide = (type: Obstacle['t'], options: CollideOptions = {}) => {
  const { rank = SpeedRank.LOW, godMode = false, collision = GROUND_HIT, playerX = 100 } = options;
  const callbacks = {
    onDie: jest.fn(),
    onScore: jest.fn(),
    onEffect: jest.fn(),
    onEnemyKill: jest.fn(),
    onBounce: jest.fn(),
  };
  const obstacle = buildObstacle({ t: type });
  const handler = createCollisionHandlers(rank, callbacks, godMode)[type];
  const result = handler?.(collision, obstacle, OBSTACLE_X, playerX);
  return { ...callbacks, obstacle, handler, result };
};

describe('createCollisionHandlers', () => {
  describe('登録されている種類', () => {
    it.each([
      ObstacleType.HOLE_S,
      ObstacleType.HOLE_L,
      ObstacleType.ROCK,
      ObstacleType.ENEMY,
      ObstacleType.ENEMY_V,
      ObstacleType.SCORE,
      ObstacleType.REVERSE,
      ObstacleType.FORCE_JUMP,
    ])('%s にハンドラがある', type => {
      expect(collide(type).handler).toBeDefined();
    });

    it.each([ObstacleType.TAKEN, ObstacleType.DEAD])('%s にはハンドラが無い', type => {
      expect(collide(type).handler).toBeUndefined();
    });
  });

  describe('小さい穴', () => {
    it('LOW ランクで地上にいると落下死する', () => {
      const { result, onDie } = collide(ObstacleType.HOLE_S);
      expect(result).toBe(true);
      expect(onDie).toHaveBeenCalledWith('fall');
    });

    it.each([SpeedRank.MID, SpeedRank.HIGH])('ランク %s では落ちない', rank => {
      const { result, onDie } = collide(ObstacleType.HOLE_S, { rank });
      expect(result).toBe(false);
      expect(onDie).not.toHaveBeenCalled();
    });

    it('空中では落ちない', () => {
      const { result, onDie } = collide(ObstacleType.HOLE_S, { collision: AIR_HIT });
      expect(result).toBe(false);
      expect(onDie).not.toHaveBeenCalled();
    });

    it('神モードでは死亡しない', () => {
      expect(collide(ObstacleType.HOLE_S, { godMode: true }).onDie).not.toHaveBeenCalled();
    });
  });

  describe('大きい穴', () => {
    it.each(ALL_RANKS)('ランク %s でも地上にいると落下死する', rank => {
      const { result, onDie } = collide(ObstacleType.HOLE_L, { rank });
      expect(result).toBe(true);
      expect(onDie).toHaveBeenCalledWith('fall');
    });

    it('空中では落ちない', () => {
      const { result, onDie } = collide(ObstacleType.HOLE_L, { collision: AIR_HIT });
      expect(result).toBe(false);
      expect(onDie).not.toHaveBeenCalled();
    });

    it('神モードでは死亡しない', () => {
      expect(collide(ObstacleType.HOLE_L, { godMode: true }).onDie).not.toHaveBeenCalled();
    });
  });

  describe('岩', () => {
    it.each([
      ['地上', GROUND_HIT],
      ['空中', AIR_HIT],
    ])('%sで当たると死亡する', (_name, collision) => {
      const { result, onDie } = collide(ObstacleType.ROCK, { collision, rank: SpeedRank.HIGH });
      expect(result).toBe(true);
      expect(onDie).toHaveBeenCalledWith('rock');
    });

    it('当たっていなければ何も起こらない', () => {
      const { result, onDie } = collide(ObstacleType.ROCK, { collision: NO_HIT });
      expect(result).toBe(false);
      expect(onDie).not.toHaveBeenCalled();
    });

    it('神モードでは死亡しない', () => {
      expect(collide(ObstacleType.ROCK, { godMode: true }).onDie).not.toHaveBeenCalled();
    });
  });

  describe.each([ObstacleType.ENEMY, ObstacleType.ENEMY_V])('敵（%s）', type => {
    it('当たっていなければ何も起こらない', () => {
      const { result, onDie, onEnemyKill, onBounce } = collide(type, { collision: NO_HIT });
      expect(result).toBe(false);
      expect(onDie).not.toHaveBeenCalled();
      expect(onEnemyKill).not.toHaveBeenCalled();
      expect(onBounce).not.toHaveBeenCalled();
    });

    it('HIGH ランクでは死亡する', () => {
      const { result, onDie } = collide(type, { rank: SpeedRank.HIGH });
      expect(result).toBe(true);
      expect(onDie).toHaveBeenCalledWith('enemy');
    });

    it.each([false, true])('MID ランクでは倒して減速する（神モード: %s）', godMode => {
      const { result, obstacle, onEnemyKill, onDie } = collide(type, { rank: SpeedRank.MID, godMode });
      expect(result).toBe('slow');
      expect(obstacle.t).toBe(ObstacleType.DEAD);
      expect(onEnemyKill).toHaveBeenCalledWith(OBSTACLE_X);
      expect(onDie).not.toHaveBeenCalled();
    });

    it.each([
      ['左', OBSTACLE_X - 10, -Config.combat.bounceSpeed],
      ['右', OBSTACLE_X + 10, Config.combat.bounceSpeed],
    ])('LOW ランクで敵の%s側から当たると来た側へ弾かれる', (_side, playerX, velocity) => {
      const { result, onBounce, onDie } = collide(type, { playerX });
      expect(result).toBe(false);
      expect(onBounce).toHaveBeenCalledWith(velocity);
      expect(onDie).not.toHaveBeenCalled();
    });

    it('神モードでは HIGH で死亡せず、LOW で弾かれない', () => {
      expect(collide(type, { rank: SpeedRank.HIGH, godMode: true }).onDie).not.toHaveBeenCalled();
      expect(collide(type, { rank: SpeedRank.LOW, godMode: true }).onBounce).not.toHaveBeenCalled();
    });
  });

  describe('アイテム', () => {
    it('スコアアイテムは取得済みになり、位置とともに加点を伝える', () => {
      const { result, obstacle, onScore } = collide(ObstacleType.SCORE);
      expect(result).toBe(false);
      expect(obstacle.t).toBe(ObstacleType.TAKEN);
      expect(onScore).toHaveBeenCalledWith(OBSTACLE_X);
    });

    it.each([
      [ObstacleType.REVERSE, 'reverse'],
      [ObstacleType.FORCE_JUMP, 'forceJ'],
    ])('%s は取得済みになり、効果を伝える', (type, effect) => {
      const { result, obstacle, onEffect } = collide(type);
      expect(result).toBe(false);
      expect(obstacle.t).toBe(ObstacleType.TAKEN);
      expect(onEffect).toHaveBeenCalledWith(effect);
    });

    it.each([ObstacleType.SCORE, ObstacleType.REVERSE, ObstacleType.FORCE_JUMP])(
      '%s は当たっていなければ取得されない',
      type => {
        const { result, obstacle, onScore, onEffect } = collide(type, { collision: NO_HIT });
        expect(result).toBe(false);
        expect(obstacle.t).toBe(type);
        expect(onScore).not.toHaveBeenCalled();
        expect(onEffect).not.toHaveBeenCalled();
      }
    );
  });
});

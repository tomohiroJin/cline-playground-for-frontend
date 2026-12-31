/**
 * 敵の攻撃が届く範囲のテスト
 */
import { createTestMap, createTestWall } from '../../../__tests__/test-utils';
import { TileType } from '../../types/world';
import { WallState, WallType } from '../../types/gimmicks';
import { canReach, getReachTiles } from './attack-reach';

const enemy = { x: 5, y: 5, attackRange: 3 };

describe('敵の攻撃が届く範囲', () => {
  it('縦横の合計が射程以内のマスに届き、それより遠いマスには届かない', () => {
    const map = createTestMap(12, 12);
    expect(canReach(enemy, { x: 8, y: 5 }, map)).toBe(true);
    expect(canReach(enemy, { x: 6, y: 7 }, map)).toBe(true);
    expect(canReach(enemy, { x: 9, y: 5 }, map)).toBe(false);
  });

  it('壁を1枚挟んだ相手には届かない', () => {
    const map = createTestMap(12, 12);
    map[5][6] = TileType.WALL;
    expect(canReach(enemy, { x: 7, y: 5 }, map)).toBe(false);
  });

  it('壁の角の向こうへは、開いている側から届く', () => {
    const map = createTestMap(12, 12);
    map[5][6] = TileType.WALL;
    expect(canReach(enemy, { x: 6, y: 6 }, map)).toBe(true);
    map[6][5] = TileType.WALL;
    expect(canReach(enemy, { x: 6, y: 6 }, map)).toBe(false);
  });

  it('プレイヤーの攻撃と同じく、壊れた壁とすり抜け壁の向こうには届く', () => {
    const map = createTestMap(12, 12);
    map[5][6] = TileType.WALL;
    const target = { x: 7, y: 5 };
    expect(canReach(enemy, target, map, [createTestWall(WallType.BREAKABLE, 6, 5)])).toBe(false);
    expect(canReach(enemy, target, map, [createTestWall(WallType.BREAKABLE, 6, 5, WallState.BROKEN)])).toBe(true);
    expect(canReach(enemy, target, map, [createTestWall(WallType.PASSABLE, 6, 5)])).toBe(true);
  });

  it('床に示すマスは、攻撃が届くマスと一致する', () => {
    const map = createTestMap(12, 12);
    map[5][6] = TileType.WALL;
    const shown = getReachTiles(enemy, map).map(({ x, y }) => `${x},${y}`).sort();
    const reached = map
      .flatMap((row, y) => row.map((_, x) => ({ x, y })))
      .filter(tile => canReach(enemy, tile, map))
      .map(({ x, y }) => `${x},${y}`)
      .sort();
    expect(shown).toEqual(reached);
    expect(shown).not.toContain('6,5');
  });

  it('攻撃しない敵には、届くマスがない', () => {
    expect(getReachTiles({ ...enemy, attackRange: 0 }, createTestMap(12, 12))).toEqual([]);
  });
});

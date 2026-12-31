import { TileType } from '../../domain/types/world';
import type { GameMap } from '../../domain/types/world';
import { computeVisibilityPolygon } from './visibility';

/** # が壁、それ以外が床 */
const toMap = (rows: readonly string[]): GameMap =>
  rows.map(row => [...row].map(key => (key === '#' ? TileType.WALL : TileType.FLOOR)));

const ROOM = toMap([
  '###########',
  '#         #',
  '#    #    #',
  '#         #',
  '###########',
]);

describe('灯りの届く範囲', () => {
  it('壁の面までは届き、壁を突き抜けない', () => {
    const polygon = computeVisibilityPolygon(ROOM, { x: 2.5, y: 2.5 }, 20);
    for (const { x, y } of polygon) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(11);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(5);
    }
    // 真右の線は、x=5 の柱の面を照らして止まる
    expect(polygon[0].x).toBeGreaterThan(5);
    expect(polygon[0].x).toBeLessThanOrEqual(6);
  });

  it('遮る物がなければ、灯りの半径で止まる', () => {
    const [right] = computeVisibilityPolygon(ROOM, { x: 2.5, y: 1.5 }, 3);
    expect(right.x).toBeCloseTo(5.5);
  });

  it('壊した壁は光を通す', () => {
    const [right] = computeVisibilityPolygon(ROOM, { x: 2.5, y: 2.5 }, 6, new Set(['5,2']));
    expect(right.x).toBeCloseTo(8.5);
  });
});

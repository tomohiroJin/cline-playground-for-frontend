import { blockHideSpots, chooseHideSpots, isCornerCell, isInHideSpot } from './hide-spot';
import { mazeService } from './maze-service';
import { walkingDistances } from './pathfinding';
import { OPEN_MAZE_7X7 } from '../../test-helpers/fixed-maze';

/** 鍵を置かない開けた迷路での選び方 */
const chooseInOpenMaze = (candidates: { x: number; y: number }[], count: number) =>
  chooseHideSpots({ maze: OPEN_MAZE_7X7, candidates, count, keys: [], start: { x: 1, y: 1 } });

describe('hide-spot', () => {
  test.each([
    ['隅', 1, 1, true],
    ['壁沿い', 3, 1, false],
    ['中央', 3, 3, false],
  ])('%sのセルが隅かどうかを判定する', (_name, x, y, expected) => {
    expect(isCornerCell(OPEN_MAZE_7X7, { x, y })).toBe(expected);
  });

  test('隅のセルだけから、離れた順に選ぶ', () => {
    const candidates = [
      { x: 3, y: 3 }, { x: 1, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 5 }, { x: 3, y: 1 },
    ];
    expect(chooseInOpenMaze(candidates, 2)).toEqual([
      { x: 1.5, y: 1.5 },
      { x: 5.5, y: 5.5 },
    ]);
  });

  test('隅が足りなければ、同じ場所を重ねずにある分だけ返す', () => {
    expect(chooseInOpenMaze([{ x: 1, y: 1 }, { x: 3, y: 3 }], 4)).toEqual([
      { x: 1.5, y: 1.5 },
    ]);
    expect(chooseInOpenMaze([], 4)).toEqual([]);
  });

  test('鍵があると、鍵から少し離れた、開始地点に近い側の隅を先に選ぶ', () => {
    // 2セル幅の一本道。左端が開始地点、右寄りに鍵
    const corridor = ['1'.repeat(16), `1${'0'.repeat(14)}1`, `1${'0'.repeat(14)}1`, '1'.repeat(16)]
      .map(row => [...row].map(Number));
    const candidates = [{ x: 14, y: 1 }, { x: 14, y: 2 }, { x: 1, y: 2 }];
    const plan = { maze: corridor, candidates, count: 1, start: { x: 1, y: 1 } };

    expect(chooseHideSpots({ ...plan, keys: [{ x: 6, y: 1 }] })).toEqual([{ x: 1.5, y: 2.5 }]);
    expect(chooseHideSpots({ ...plan, keys: [{ x: 9, y: 1 }] })).toEqual([{ x: 14.5, y: 1.5 }]);
  });

  test('隠れ場所と隣を塞いだ迷路でも、2セル幅の曲がり角は斜め向かいを通り抜けられる', () => {
    const corner = mazeService.expand([[1, 1, 1, 1], [1, 0, 0, 1], [1, 0, 1, 1], [1, 1, 1, 1]], 2);
    const blocked = blockHideSpots(corner, [{ x: 2.5, y: 2.5 }]);

    expect(blocked[2][2]).toBe(1);
    expect(walkingDistances(blocked, 5, 3)[5][3]).toBeLessThan(Infinity);
    expect(corner[2][2]).toBe(0);
  });

  test('中心から半径の内側だけを、隠れ場所の中とみなす', () => {
    const spots = [{ x: 1.5, y: 1.5 }];
    expect(isInHideSpot(spots, 1.9, 1.5)).toBe(true);
    expect(isInHideSpot(spots, 2.5, 1.5)).toBe(false);
    expect(isInHideSpot([], 1.5, 1.5)).toBe(false);
  });
});

import { chooseHideSpots, isCornerCell, isInHideSpot } from './hide-spot';
import { OPEN_MAZE_7X7 } from '../../test-helpers/fixed-maze';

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
    expect(chooseHideSpots(OPEN_MAZE_7X7, candidates, 2)).toEqual([
      { x: 1.5, y: 1.5 },
      { x: 5.5, y: 5.5 },
    ]);
  });

  test('隅が足りなければ、同じ場所を重ねずにある分だけ返す', () => {
    expect(chooseHideSpots(OPEN_MAZE_7X7, [{ x: 1, y: 1 }, { x: 3, y: 3 }], 4)).toEqual([
      { x: 1.5, y: 1.5 },
    ]);
    expect(chooseHideSpots(OPEN_MAZE_7X7, [], 4)).toEqual([]);
  });

  test('中心から半径の内側だけを、隠れ場所の中とみなす', () => {
    const spots = [{ x: 1.5, y: 1.5 }];
    expect(isInHideSpot(spots, 1.9, 1.5)).toBe(true);
    expect(isInHideSpot(spots, 2.5, 1.5)).toBe(false);
    expect(isInHideSpot([], 1.5, 1.5)).toBe(false);
  });
});

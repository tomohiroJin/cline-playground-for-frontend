import { BOARD_SIZE, isInsideBoard, isSamePosition, movePosition, toPositionKey } from './position';

describe('position（盤面の座標）', () => {
  it('盤面は 7×7 である', () => {
    expect(BOARD_SIZE).toBe(7);
  });

  it.each([
    ['up', { x: 3, y: 2 }],
    ['down', { x: 3, y: 4 }],
    ['left', { x: 2, y: 3 }],
    ['right', { x: 4, y: 3 }],
  ] as const)('%s へ動かすと上下左右の隣の座標になる', (direction, expected) => {
    expect(movePosition({ x: 3, y: 3 }, direction)).toEqual(expected);
  });

  it.each([
    [{ x: 0, y: 0 }, true],
    [{ x: 6, y: 6 }, true],
    [{ x: -1, y: 0 }, false],
    [{ x: 0, y: 7 }, false],
  ])('%o が盤面の中かどうかを判定する', (position, expected) => {
    expect(isInsideBoard(position)).toBe(expected);
  });

  it('同じ座標かどうかを判定する', () => {
    expect(isSamePosition({ x: 1, y: 2 }, { x: 1, y: 2 })).toBe(true);
    expect(isSamePosition({ x: 1, y: 2 }, { x: 2, y: 1 })).toBe(false);
  });

  it('座標を「x,y」の文字列にする', () => {
    expect(toPositionKey({ x: 4, y: 5 })).toBe('4,5');
  });
});

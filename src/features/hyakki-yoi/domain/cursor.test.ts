import { moveCursor } from './cursor';

const SIZE = { rows: 3, cols: 4 };

describe('moveCursor（十字カーソルの移動）', () => {
  it.each([
    ['up', { row: 0, col: 1 }],
    ['down', { row: 2, col: 1 }],
    ['left', { row: 1, col: 0 }],
    ['right', { row: 1, col: 2 }],
  ] as const)('%s で隣のマスへ動く', (direction, expected) => {
    expect(moveCursor({ row: 1, col: 1 }, direction, SIZE)).toEqual(expected);
  });

  it.each([
    ['up', { row: 0, col: 0 }],
    ['left', { row: 0, col: 0 }],
  ] as const)('左上の角から %s へは動かない', (direction, expected) => {
    expect(moveCursor({ row: 0, col: 0 }, direction, SIZE)).toEqual(expected);
  });

  it.each([
    ['down', { row: 2, col: 3 }],
    ['right', { row: 2, col: 3 }],
  ] as const)('右下の角から %s へは動かない', (direction, expected) => {
    expect(moveCursor({ row: 2, col: 3 }, direction, SIZE)).toEqual(expected);
  });
});

import { PROP_CELL } from './hall';
import { wallSides } from './wall-side';

describe('wallSides', () => {
  test('壁に面した向きだけを返し、像は壁に数えない', () => {
    const maze = [[1, 1, 1], [1, 0, 0], [1, PROP_CELL, 1]];
    expect(wallSides(maze, { x: 1, y: 1 })).toEqual([{ dx: -1, dy: 0 }, { dx: 0, dy: -1 }]);
  });

  test('まわりが全部通路なら空', () => {
    expect(wallSides([[0, 0, 0], [0, 0, 0], [0, 0, 0]], { x: 1, y: 1 })).toEqual([]);
  });
});

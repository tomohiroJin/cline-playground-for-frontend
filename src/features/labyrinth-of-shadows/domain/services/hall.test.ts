import { createSeededRandom } from '../../../../tests/seeded-random';
import { carveHall, hallOrigin, isInHall, PROP_CELL } from './hall';
import { mazeService } from './maze-service';
import { walkingDistances } from './pathfinding';

const build = (size: number, seed: number) =>
  carveHall(mazeService.expand(mazeService.create(size, createSeededRandom(seed)), 2), size, 2);

describe('大広間', () => {
  test('論理迷路の奇数の位置から始まり、中央に最も近い', () => {
    expect([9, 11, 14].map(hallOrigin)).toEqual([3, 3, 5]);
  });

  test.each([9, 11, 14])('大きさ %i の迷路で、6×6 が開き、中央の 2×2 だけが像になる', size => {
    const { maze, hall } = build(size, 1);
    const inside = maze.slice(hall.y, hall.y + hall.size).map(row => row.slice(hall.x, hall.x + hall.size));
    expect(inside.map(row => row.map(c => (c === PROP_CELL ? 'o' : c === 0 ? '.' : '#')).join(''))).toEqual([
      '......', '......', '..oo..', '..oo..', '......', '......',
    ]);
  });

  test.each([1, 2, 3, 4, 5])('種 %i で、すべての通路に歩いて行ける', seed => {
    const { maze, hall } = build(11, seed);
    const walk = walkingDistances(maze, hall.x, hall.y);
    const unreachable = maze.flatMap((row, y) => row.filter((c, x) => c === 0 && walk[y][x] === Infinity));
    expect(unreachable).toEqual([]);
  });

  test('元の迷路を書き換えない', () => {
    const maze = mazeService.expand(mazeService.create(9, createSeededRandom(1)), 2);
    const before = JSON.stringify(maze);
    carveHall(maze, 9, 2);
    expect(JSON.stringify(maze)).toBe(before);
  });

  test('広間の中にいるかを、端も含めて判定する', () => {
    const hall = { x: 6, y: 6, size: 6 };
    expect([[6, 6], [11.9, 11.9], [12, 8], [5.9, 8]].map(([x, y]) => isInHall(hall, x, y)))
      .toEqual([true, true, false, false]);
  });
});

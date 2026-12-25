import { computeClues, computeLineClue } from './clues';
import type { Grid } from './grid';

const toGrid = (rows: readonly string[]): Grid => rows.map((row) => [...row].map((cell) => cell === '#'));

describe('computeLineClue（1本の行・列の数字）', () => {
  it.each([
    ['#####', [5]],
    ['.###.', [3]],
    ['##.#.', [2, 1]],
    ['#.#.#', [1, 1, 1]],
    ['....#', [1]],
  ])('%s の数字は %j になる', (line, expected) => {
    const [cells] = toGrid([line]);

    expect(computeLineClue(cells ?? [])).toEqual(expected);
  });

  it('塗ったマスが無い行の数字は空になる', () => {
    expect(computeLineClue([false, false, false])).toEqual([]);
  });
});

describe('computeClues（盤面全体の数字）', () => {
  it('行の数字を上から、列の数字を左から順に返す', () => {
    const grid = toGrid(['##.', '..#', '#.#']);

    expect(computeClues(grid)).toEqual({
      rows: [[2], [1], [1, 1]],
      cols: [[1, 1], [1], [2]],
    });
  });
});

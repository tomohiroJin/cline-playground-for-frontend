/**
 * 収録する問題。いまは名簿の先頭3体（鬼・火・傘、いずれも 10×10）。
 * 絵は初稿で、人が直す前提（design.md「ドット絵の方針」）。
 * 絵を変えたら puzzles.test.ts の品質ゲートを通すこと。
 */
import { computeClues } from './clues';
import type { Clues } from './clues';
import type { Grid } from './grid';

export type Puzzle = {
  readonly id: string;
  /** 完成したときに表示する名前 */
  readonly name: string;
  /** 答えの絵。数字の算出と検証にだけ使い、完成判定には使わない */
  readonly solution: Grid;
  readonly clues: Clues;
};

const definePuzzle = (id: string, name: string, rows: ReadonlyArray<string>): Puzzle => {
  const solution = rows.map((row) => [...row].map((cell) => cell === '#'));
  return { id, name, solution, clues: computeClues(solution) };
};

export const PUZZLES: ReadonlyArray<Puzzle> = [
  // 横向きの鬼。角、目（白抜き）、右手に棒、走る脚
  definePuzzle('oni', '青鬼', [
    '..#.......',
    '..##.....#',
    '.#####..##',
    '##.####.##',
    '#######.##',
    '.########.',
    '..#####...',
    '..######..',
    '.###..##..',
    '.##....###',
  ]),
  // 涙の形の炎。中を抜き、尾を左下へ流す
  definePuzzle('onibi', '鬼火', [
    '....#.....',
    '....##....',
    '...####...',
    '..######..',
    '.###..###.',
    '.##....###',
    '.###..####',
    '..#######.',
    '...#####..',
    '####......',
  ]),
  // 開いた傘。一つ目（白抜き）、傘のふち、柄と一本足
  definePuzzle('karakasa', '唐傘', [
    '....#.....',
    '...###....',
    '..##.###..',
    '.########.',
    '##########',
    '#..#.#..##',
    '....##....',
    '...##.....',
    '...##.....',
    '.####.....',
  ]),
];

/**
 * 最初の縦切り用の固定問題（5×5、傘の形）。
 * 12問の本番データを入れるときに差し替える。
 */
import { computeClues } from './clues';
import type { Clues } from './clues';
import type { Grid } from './grid';

/** 問題。画面には数字だけを渡し、答えの絵は渡さない */
export type Puzzle = {
  readonly clues: Clues;
};

const SOLUTION_ROWS = ['..#..', '.###.', '#####', '..#..', '.##..'] as const;

/** 答えの絵。数字の算出と検証にだけ使う */
export const FIRST_PUZZLE_SOLUTION: Grid = SOLUTION_ROWS.map((row) => [...row].map((cell) => cell === '#'));

export const FIRST_PUZZLE: Puzzle = {
  clues: computeClues(FIRST_PUZZLE_SOLUTION),
};

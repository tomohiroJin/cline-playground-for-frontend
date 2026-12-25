/**
 * 開発用の 15×15 の試し盤。15×15 の5体の絵が入るまで、盤面の表示と操作を確かめるために置く。
 * 名簿の妖怪ではない（入れ子の四角の模様）。`/hyakki-yoi?dev=1&sample=15` のときだけ使い、本番の導線には出さない。
 * 15×15 の問題を収録したら、このファイルと、ページの試し盤の分岐を消す。
 */
import { computeClues } from './clues';
import type { Puzzle } from './puzzles';

const ROWS: ReadonlyArray<string> = [
  '###############',
  '#.............#',
  '#.###########.#',
  '#.#.........#.#',
  '#.#.#######.#.#',
  '#.#.#.....#.#.#',
  '#.#.#.###.#.#.#',
  '#.#.#.###.#.#.#',
  '#.#.#.###.#.#.#',
  '#.#.#.....#.#.#',
  '#.#.#######.#.#',
  '#.#.........#.#',
  '#.###########.#',
  '#.............#',
  '###############',
];

const solution = ROWS.map((row) => [...row].map((cell) => cell === '#'));

export const SAMPLE_WIDE_PUZZLE: Puzzle = {
  id: 'sample-15',
  name: '試しの盤',
  riddle: '十五の升目（開発用）',
  solution,
  clues: computeClues(solution),
};

import { computeClues } from './clues';
import { PUZZLES } from './puzzles';
import type { Puzzle } from './puzzles';
import { inspectQuality } from './puzzle-quality-test-helpers';
import { solvePuzzle } from './solver';

const countCells = (puzzle: Puzzle): number => puzzle.clues.rows.length * puzzle.clues.cols.length;

const rateDifficulty = (puzzle: Puzzle): number => solvePuzzle(puzzle.clues).sweeps;

describe('PUZZLES（収録する問題）', () => {
  it('名簿の先頭3体を、名簿の順に収録する', () => {
    expect(PUZZLES.map((puzzle) => `${puzzle.id}:${puzzle.name}`)).toEqual(['oni:青鬼', 'onibi:鬼火', 'karakasa:唐傘']);
  });

  it('謎かけは名簿のものを使う', () => {
    expect(PUZZLES.map((puzzle) => puzzle.riddle)).toEqual(['先に立つ青', '誰も持たない灯', '開けば人、閉じれば棒']);
  });

  it.each(PUZZLES.map((puzzle) => [puzzle.name, puzzle] as const))('%s は 10×10 の盤面である', (_, puzzle) => {
    expect([puzzle.solution.length, ...puzzle.solution.map((row) => row.length)]).toEqual(Array(11).fill(10));
  });

  it.each(PUZZLES.map((puzzle) => [puzzle.name, puzzle] as const))(
    '%s の数字は、答えの絵から算出したものと一致する',
    (_, puzzle) => {
      expect(puzzle.clues).toEqual(computeClues(puzzle.solution));
    },
  );

  it.each(PUZZLES.map((puzzle) => [puzzle.name, puzzle] as const))(
    '%s は品質ゲート 1〜5（推論だけで解ける・塗りの比率・空の行列・最初の掃引・市松と孤立）を通る',
    (_, puzzle) => {
      expect(inspectQuality(puzzle.solution)).toEqual([]);
    },
  );

  it('収録順は難易度（掃引回数）の昇順で、同じ値ならマス数の少ない方が先になる（ゲート6）', () => {
    const keys = PUZZLES.map((puzzle) => [rateDifficulty(puzzle), countCells(puzzle)] as const);
    const sorted = [...keys].sort((a, b) => a[0] - b[0] || a[1] - b[1]);

    expect(keys).toEqual(sorted);
  });
});

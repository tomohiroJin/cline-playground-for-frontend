import { PUZZLES } from './puzzles';
import type { Puzzle } from './puzzles';
import { SOLVE_ORDER } from './solve-order';
import { solvePuzzle } from './solver';

const findPuzzle = (id: string): Puzzle | undefined => PUZZLES.find((puzzle) => puzzle.id === id);

const countCells = (puzzle: Puzzle): number => puzzle.clues.rows.length * puzzle.clues.cols.length;

const rateDifficulty = (puzzle: Puzzle): number => solvePuzzle(puzzle.clues).sweeps;

describe('SOLVE_ORDER（解く順番。仮の値）', () => {
  it('収録している問題を、ちょうど1回ずつ並べる', () => {
    expect([...SOLVE_ORDER].sort()).toEqual(PUZZLES.map((puzzle) => puzzle.id).sort());
  });

  it('難易度（掃引回数）の昇順で、同じ値ならマス数の少ない方が先になる（ゲート6）', () => {
    const keys = SOLVE_ORDER.map((id) => findPuzzle(id)).map((puzzle) =>
      puzzle === undefined ? [] : [rateDifficulty(puzzle), countCells(puzzle)],
    );
    const sorted = [...keys].sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0) || (a[1] ?? 0) - (b[1] ?? 0));

    expect(keys).toEqual(sorted);
  });

  it('難易度もマス数も同じ問題は、名簿の順に並べる', () => {
    const rosterPosition = (id: string): number => PUZZLES.findIndex((puzzle) => puzzle.id === id);
    const keys = SOLVE_ORDER.map((id) => {
      const puzzle = findPuzzle(id);
      return puzzle === undefined ? [] : [rateDifficulty(puzzle), countCells(puzzle), rosterPosition(id)];
    });
    const sorted = [...keys].sort(
      (a, b) => (a[0] ?? 0) - (b[0] ?? 0) || (a[1] ?? 0) - (b[1] ?? 0) || (a[2] ?? 0) - (b[2] ?? 0),
    );

    expect(keys).toEqual(sorted);
  });
});

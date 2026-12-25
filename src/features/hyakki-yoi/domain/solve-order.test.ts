import { PUZZLES } from './puzzles';
import type { Puzzle } from './puzzles';
import { ROSTER } from './roster';
import { SOLVE_ORDER } from './solve-order';

const findPuzzle = (id: string): Puzzle | undefined => PUZZLES.find((puzzle) => puzzle.id === id);

const countCells = (id: string): number => {
  const puzzle = findPuzzle(id);
  return puzzle === undefined ? 0 : puzzle.clues.rows.length * puzzle.clues.cols.length;
};

const rosterPosition = (id: string): number => ROSTER.findIndex((yokai) => yokai.id === id);

describe('SOLVE_ORDER（解く順番）', () => {
  it('収録している問題を、ちょうど1回ずつ並べる', () => {
    expect([...SOLVE_ORDER].sort()).toEqual(PUZZLES.map((puzzle) => puzzle.id).sort());
  });

  it('品質ゲート6: 盤面の小さい順で、同じ大きさの中では名簿順に並べる', () => {
    const sorted = [...SOLVE_ORDER].sort(
      (a, b) => countCells(a) - countCells(b) || rosterPosition(a) - rosterPosition(b),
    );

    expect(SOLVE_ORDER).toEqual(sorted);
  });

  it('10×10 の7問のあとに、15×15 の5問が来る', () => {
    expect(SOLVE_ORDER.map(countCells)).toEqual([...Array(7).fill(100), ...Array(5).fill(225)]);
  });

  it('最初が鬼、最後が鵺である', () => {
    expect([SOLVE_ORDER[0], SOLVE_ORDER.at(-1)]).toEqual(['oni', 'nue']);
  });

  it('仕様の期待値（鬼・火・傘・琵・目・狐・猫・輪・首・狼・天・鵺）と一致する', () => {
    const cards = SOLVE_ORDER.map((id) => ROSTER.find((yokai) => yokai.id === id)?.card).join('・');

    expect(cards).toBe('鬼・火・傘・琵・目・狐・猫・輪・首・狼・天・鵺');
  });
});

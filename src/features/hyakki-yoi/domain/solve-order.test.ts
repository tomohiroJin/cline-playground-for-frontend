import { PUZZLES } from './puzzles';
import type { Puzzle } from './puzzles';
import { ROSTER } from './roster';
import { FORMER_SOLVE_ORDER, SOLVE_ORDER } from './solve-order';
import { solvePuzzle } from './solver';

const findPuzzle = (id: string): Puzzle | undefined => PUZZLES.find((puzzle) => puzzle.id === id);

const countCells = (id: string): number => {
  const puzzle = findPuzzle(id);
  return puzzle === undefined ? 0 : puzzle.clues.rows.length * puzzle.clues.cols.length;
};

const rosterPosition = (id: string): number => ROSTER.findIndex((yokai) => yokai.id === id);

const toCards = (ids: ReadonlyArray<string>): string =>
  ids.map((id) => ROSTER.find((yokai) => yokai.id === id)?.card).join('・');

describe('SOLVE_ORDER（解く順番）', () => {
  it('収録している問題を、ちょうど1回ずつ並べる', () => {
    expect([...SOLVE_ORDER].sort()).toEqual(PUZZLES.map((puzzle) => puzzle.id).sort());
  });

  it('10×10 の7問のあとに、15×15 の5問が来る', () => {
    expect(SOLVE_ORDER.map(countCells)).toEqual([...Array(7).fill(100), ...Array(5).fill(225)]);
  });

  it('品質ゲート6: 10×10 は名簿順に並べる', () => {
    const small = SOLVE_ORDER.slice(0, 7);

    expect(small).toEqual([...small].sort((a, b) => rosterPosition(a) - rosterPosition(b)));
  });

  it('品質ゲート6: 15×15 はいちばん易しいものから始め、いちばん手ごわいものを最後の1つ前に置く', () => {
    const sweeps = SOLVE_ORDER.slice(7).map((id) => solvePuzzle(findPuzzle(id)?.clues ?? { rows: [], cols: [] }).sweeps);

    expect(sweeps).toEqual([3, 5, 4, 11, 7]);
  });

  it('最初が鬼、十体めが狼（幕間「曲がった行」が狼の絵の裏の話なので）、最後が鵺である', () => {
    expect([SOLVE_ORDER[0], SOLVE_ORDER[9], SOLVE_ORDER.at(-1)]).toEqual(['oni', 'okuriokami', 'nue']);
  });

  it('仕様の期待値（鬼・火・傘・琵・目・狐・猫・首・天・狼・輪・鵺）と一致する', () => {
    expect(toCards(SOLVE_ORDER)).toBe('鬼・火・傘・琵・目・狐・猫・首・天・狼・輪・鵺');
  });

  it('前の順番も、前の保存を読むために覚えている', () => {
    expect(toCards(FORMER_SOLVE_ORDER)).toBe('鬼・火・傘・琵・目・狐・猫・輪・首・狼・天・鵺');
  });
});

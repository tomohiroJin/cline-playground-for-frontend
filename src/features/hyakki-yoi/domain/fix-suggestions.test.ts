import { computeClues } from './clues';
import { listStuckCells, MAX_SUGGESTIONS, suggestFixes } from './fix-suggestions';
import type { FixSuggestion } from './fix-suggestions';
import type { Grid } from './grid';
import { PUZZLES } from './puzzles';
import { solvePuzzle } from './solver';

const toGrid = (rows: ReadonlyArray<string>): Grid => rows.map((row) => [...row].map((cell) => cell === '#'));

const applyFix = (grid: Grid, { cells }: FixSuggestion): Grid =>
  grid.map((line, row) => line.map((filled, col) => (cells.some((cell) => cell.row === row && cell.col === col) ? !filled : filled)));

const isSolvable = (grid: Grid): boolean => solvePuzzle(computeClues(grid)).status === 'solved';

/** 2×2 の市松模様。数字からは、どちらの斜めか決まらない */
const CHECKER = toGrid(['#.', '.#']);
/** 市松模様が2つ、離れてある。1マスを直しても、もう片方が決まらない */
const TWO_CHECKERS = toGrid(['#..#.', '.#.#.', '...#.', '.#...', '#....']);

describe('listStuckCells（推論が止まった時点の未確定マス）', () => {
  it('推論だけで解ける絵なら、空', () => {
    expect(listStuckCells(PUZZLES[0]?.solution ?? [])).toEqual([]);
  });

  it('市松模様は、4マスとも未確定のまま止まる', () => {
    expect(listStuckCells(CHECKER)).toHaveLength(4);
  });
});

describe('suggestFixes（直し方の候補）', () => {
  it('推論だけで解ける絵には、候補を出さない', () => {
    expect(suggestFixes(PUZZLES[0]?.solution ?? [])).toEqual([]);
  });

  it('1マスの反転で解けるなら、1マスの候補を出す', () => {
    expect(suggestFixes(CHECKER).map(({ cells }) => cells.length)).toEqual([1, 1, 1, 1]);
  });

  it('候補のとおりに反転すると、推論だけで解ける絵になる', () => {
    const fixed = suggestFixes(CHECKER).map((suggestion) => isSolvable(applyFix(CHECKER, suggestion)));

    expect(fixed).toEqual([true, true, true, true]);
  });

  it('1マスでは直らないときは、2マスの候補を出す。反転すると解ける', () => {
    const suggestions = suggestFixes(TWO_CHECKERS);

    expect([
      suggestions.length > 0,
      suggestions.every(({ cells }) => cells.length === 2),
      suggestions.every((suggestion) => isSolvable(applyFix(TWO_CHECKERS, suggestion))),
    ]).toEqual([true, true, true]);
  });

  it('輪郭から遠い順に並べる', () => {
    const distances = suggestFixes(TWO_CHECKERS).map(({ distance }) => distance);

    expect(distances).toEqual([...distances].sort((a, b) => b - a));
  });

  it('候補の数は上限までにする', () => {
    expect(suggestFixes(TWO_CHECKERS).length).toBeLessThanOrEqual(MAX_SUGGESTIONS);
  });

  it('上限を渡すと、その数までにする', () => {
    expect(suggestFixes(CHECKER, 2)).toHaveLength(2);
  });
});

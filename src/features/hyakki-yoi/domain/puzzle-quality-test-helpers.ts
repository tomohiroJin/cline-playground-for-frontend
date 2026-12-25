/**
 * 問題の品質ゲート（design.md「問題の品質ゲート」の 1〜5）。
 * 絵（答えの盤面）を受け取り、かかったゲートの名前を返す。
 *
 * いまはテスト（puzzles.test.ts）だけが使うので、テスト用の補助として置いている。
 * 開発用の描画ページなど本体から使うときは、quality.ts に名前を変えて本体のコードにする。
 */
import { computeClues } from './clues';
import type { Grid } from './grid';
import { solvePuzzle } from './solver';

export type QualityIssue =
  | 'line-solvable'
  | 'fill-ratio'
  | 'empty-lines'
  | 'first-sweep'
  | 'checkerboards'
  | 'isolated-cells';

/** 盤面の大きさで変わる上限 */
type SizeLimits = {
  readonly maxEmptyLines: number;
  readonly maxIsolatedCells: number;
};

const SMALL_BOARD_LIMITS: SizeLimits = { maxEmptyLines: 2, maxIsolatedCells: 4 };
const LARGE_BOARD_LIMITS: SizeLimits = { maxEmptyLines: 3, maxIsolatedCells: 8 };
/** この辺の長さより大きい盤面は、15×15 の上限で見る */
const SMALL_BOARD_MAX_SIDE = 10;

const MIN_FILL_RATIO = 0.3;
const MAX_FILL_RATIO = 0.7;
const MAX_CHECKERBOARDS = 2;

const isFilled = (grid: Grid, row: number, col: number): boolean => grid[row]?.[col] === true;

const listPositions = (grid: Grid): ReadonlyArray<readonly [number, number]> =>
  grid.flatMap((cells, row) => cells.map((_, col) => [row, col] as const));

/** 塗りの比率（塗ったマス数 ÷ 全マス数） */
export const computeFillRatio = (grid: Grid): number => {
  const cells = grid.flat();
  return cells.length === 0 ? 0 : cells.filter(Boolean).length / cells.length;
};

/** 塗ったマスが1つも無い行と列の本数 */
export const countEmptyLines = (grid: Grid): number => {
  const { rows, cols } = computeClues(grid);
  return [...rows, ...cols].filter((clue) => clue.length === 0).length;
};

/** 2×2 の市松模様（斜め同士だけが塗られた 2×2）の数 */
export const countCheckerboards = (grid: Grid): number =>
  listPositions(grid).filter(([row, col]) => {
    const topLeft = isFilled(grid, row, col);
    const isInside = row + 1 < grid.length && col + 1 < (grid[row]?.length ?? 0);
    return (
      isInside &&
      topLeft === isFilled(grid, row + 1, col + 1) &&
      topLeft !== isFilled(grid, row, col + 1) &&
      topLeft !== isFilled(grid, row + 1, col)
    );
  }).length;

const NEIGHBOR_OFFSETS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

/** 孤立した1マス（上下左右に塗ったマスが無い、塗ったマス）の数 */
export const countIsolatedCells = (grid: Grid): number =>
  listPositions(grid).filter(
    ([row, col]) =>
      isFilled(grid, row, col) && NEIGHBOR_OFFSETS.every(([dr, dc]) => !isFilled(grid, row + dr, col + dc)),
  ).length;

const pickLimits = (grid: Grid): SizeLimits =>
  Math.max(grid.length, grid[0]?.length ?? 0) > SMALL_BOARD_MAX_SIDE ? LARGE_BOARD_LIMITS : SMALL_BOARD_LIMITS;

/** 品質ゲート 1〜5 を調べ、かかったゲートの名前を返す。空なら合格 */
export const inspectQuality = (grid: Grid): ReadonlyArray<QualityIssue> => {
  const solved = solvePuzzle(computeClues(grid));
  const ratio = computeFillRatio(grid);
  const limits = pickLimits(grid);
  const checks: ReadonlyArray<readonly [QualityIssue, boolean]> = [
    ['line-solvable', solved.status === 'solved'],
    ['fill-ratio', ratio >= MIN_FILL_RATIO && ratio <= MAX_FILL_RATIO],
    ['empty-lines', countEmptyLines(grid) <= limits.maxEmptyLines],
    ['first-sweep', solved.determinedInFirstSweep > 0],
    ['checkerboards', countCheckerboards(grid) <= MAX_CHECKERBOARDS],
    ['isolated-cells', countIsolatedCells(grid) <= limits.maxIsolatedCells],
  ];
  return checks.filter(([, passed]) => !passed).map(([issue]) => issue);
};

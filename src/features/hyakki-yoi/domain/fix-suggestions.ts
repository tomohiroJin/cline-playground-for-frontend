/**
 * 直し方の補助（design.md「ソルバ」）。
 * 推論が止まった時点の未確定マスを挙げ、1マスの反転（無ければ2マスの反転）で推論だけで解けるようになる候補を出す。
 * 輪郭から離れた位置の反転を上位にする（輪郭を変えると、絵が変わってしまうため）。
 */
import { computeClues } from './clues';
import type { Grid } from './grid';
import { solvePuzzle } from './solver';

export type Position = { readonly row: number; readonly col: number };

export type FixSuggestion = {
  /** 反転するマス。1マスか2マス */
  readonly cells: ReadonlyArray<Position>;
  /** 輪郭（塗りと余白の境目）からの近さ。大きいほど輪郭から遠い。2マスのときは近い方の値 */
  readonly distance: number;
};

/** 出す候補の数の上限 */
export const MAX_SUGGESTIONS = 8;
/** 2マスの反転を試す、未確定マスの数の上限（これより多いと組み合わせが多すぎるので、2マスは試さない） */
export const MAX_CELLS_FOR_PAIRS = 40;

const isSolvable = (grid: Grid): boolean => solvePuzzle(computeClues(grid)).status === 'solved';

/** 推論が止まった時点の未確定マス。推論だけで解ける絵なら空 */
export const listStuckCells = (grid: Grid): ReadonlyArray<Position> =>
  solvePuzzle(computeClues(grid)).cells.flatMap((line, row) =>
    line.flatMap((cell, col) => (cell === 'unknown' ? [{ row, col }] : [])),
  );

const flip = (grid: Grid, targets: ReadonlyArray<Position>): Grid =>
  grid.map((cells, row) =>
    cells.map((filled, col) => (targets.some((target) => target.row === row && target.col === col) ? !filled : filled)),
  );

/** 色の違ういちばん近いマスまでの距離（縦横の歩数）。全部が同じ色なら、盤面の外まで届く大きな値 */
const distanceToOutline = (grid: Grid, { row, col }: Position): number => {
  const own = grid[row]?.[col] === true;
  const distances = grid.flatMap((cells, r) =>
    cells.flatMap((filled, c) => (filled === own ? [] : [Math.abs(r - row) + Math.abs(c - col)])),
  );
  return distances.length === 0 ? grid.length + (grid[0]?.length ?? 0) : Math.min(...distances);
};

const toSuggestion = (grid: Grid, cells: ReadonlyArray<Position>): FixSuggestion => ({
  cells,
  distance: Math.min(...cells.map((cell) => distanceToOutline(grid, cell))),
});

const listPairs = (cells: ReadonlyArray<Position>): ReadonlyArray<ReadonlyArray<Position>> =>
  cells.flatMap((first, index) => cells.slice(index + 1).map((second) => [first, second]));

/**
 * 直し方の候補。推論だけで解ける絵なら空。
 * 1マスの反転で解けるものがあればそれだけを、無ければ2マスの反転を、輪郭から遠い順に返す。
 */
export const suggestFixes = (grid: Grid, limit: number = MAX_SUGGESTIONS): ReadonlyArray<FixSuggestion> => {
  const stuck = listStuckCells(grid);
  if (stuck.length === 0) return [];
  const pick = (candidates: ReadonlyArray<ReadonlyArray<Position>>): ReadonlyArray<FixSuggestion> =>
    candidates
      .filter((cells) => isSolvable(flip(grid, cells)))
      .map((cells) => toSuggestion(grid, cells))
      .sort((a, b) => b.distance - a.distance)
      .slice(0, limit);
  const singles = pick(stuck.map((cell) => [cell]));
  if (singles.length > 0 || stuck.length > MAX_CELLS_FOR_PAIRS) return singles;
  return pick(listPairs(stuck));
};

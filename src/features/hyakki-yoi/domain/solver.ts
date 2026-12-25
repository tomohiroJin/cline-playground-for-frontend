/**
 * ソルバ。行・列の推論だけ（仮置きなし）で問題を解く。
 * これで全マスが確定すれば、その問題の解は一意である。
 */
import type { Clues, LineClue } from './clues';

/** 推論中のマスの状態。unknown はまだどちらとも決まっていない */
export type CellState = 'unknown' | 'filled' | 'empty';

type Line = ReadonlyArray<CellState>;
type Cells = ReadonlyArray<Line>;
type Table = ReadonlyArray<ReadonlyArray<boolean>>;

export type SolveStatus = 'solved' | 'stuck' | 'contradiction';

export type SolveResult = {
  readonly status: SolveStatus;
  /** 推論が止まった時点の盤面 */
  readonly cells: Cells;
  /** 難易度。1マス以上が確定した掃引（全行→全列の1周）の回数 */
  readonly sweeps: number;
  /** 最初の掃引で確定したマスの数 */
  readonly determinedInFirstSweep: number;
};

const canBeEmpty = (line: Line, index: number): boolean => line[index] !== 'filled';

const canFillRange = (line: Line, start: number, end: number): boolean =>
  start >= 0 && end <= line.length && line.slice(start, end).every((state) => state !== 'empty');

const lookUp = (table: Table, blocks: number, cells: number): boolean => table[blocks]?.[cells] === true;

/** 先頭 cells マスの末尾に blocks 個目の連なりを置いて、それより前に残りを置ききれるか */
const fitsWithBlockAtEnd = (table: Table, clue: LineClue, line: Line, blocks: number, cells: number): boolean => {
  const start = cells - (clue[blocks - 1] ?? 0);
  if (blocks === 0 || !canFillRange(line, start, cells)) return false;
  return start === 0 ? blocks === 1 : canBeEmpty(line, start - 1) && lookUp(table, blocks - 1, start - 1);
};

/**
 * 前向きの真偽表（動的計画法）。
 * table[blocks][cells] は「先頭 cells マスに、先頭 blocks 個の連なりをちょうど置ききれるか」。
 */
const buildPrefixTable = (clue: LineClue, line: Line): Table => {
  const table: boolean[][] = [];
  for (let blocks = 0; blocks <= clue.length; blocks += 1) {
    const row: boolean[] = [blocks === 0];
    table.push(row);
    for (let cells = 1; cells <= line.length; cells += 1) {
      const endsWithEmpty = canBeEmpty(line, cells - 1) && row[cells - 1] === true;
      row.push(endsWithEmpty || fitsWithBlockAtEnd(table, clue, line, blocks, cells));
    }
  }
  return table;
};

/** 1行の推論に使う、前向きと後ろ向きの真偽表 */
type LineTables = {
  readonly clue: LineClue;
  readonly line: Line;
  /** 先頭 cells マスに、先頭 blocks 個を置ききれるか */
  readonly fitsBefore: (blocks: number, cells: number) => boolean;
  /** start 以降のマスに、blocks 個目より後ろの連なりを置ききれるか */
  readonly fitsAfter: (blocks: number, start: number) => boolean;
};

const buildLineTables = (clue: LineClue, line: Line): LineTables => {
  const prefix = buildPrefixTable(clue, line);
  const suffix = buildPrefixTable([...clue].reverse(), [...line].reverse());
  return {
    clue,
    line,
    fitsBefore: (blocks, cells) => lookUp(prefix, blocks, cells),
    fitsAfter: (blocks, start) => lookUp(suffix, clue.length - blocks, line.length - start),
  };
};

/** このマスを空にする置き方があるか */
const canPlaceEmpty = ({ clue, line, fitsBefore, fitsAfter }: LineTables, index: number): boolean =>
  canBeEmpty(line, index) &&
  [...clue, 0].some((_, blocks) => fitsBefore(blocks, index) && fitsAfter(blocks, index + 1));

/** block 番目の連なりを start から置けるか（前後のすき間と、残りの連なりの置き場も見る） */
const canPlaceBlock = ({ clue, line, fitsBefore, fitsAfter }: LineTables, block: number, start: number): boolean => {
  const end = start + (clue[block] ?? 0);
  if (!canFillRange(line, start, end)) return false;
  const before = start === 0 ? block === 0 : canBeEmpty(line, start - 1) && fitsBefore(block, start - 1);
  const after =
    end === line.length ? block === clue.length - 1 : canBeEmpty(line, end) && fitsAfter(block + 1, end + 1);
  return before && after;
};

/** このマスを塗る置き方があるか */
const canPlaceFilled = (tables: LineTables, index: number): boolean =>
  tables.clue.some((length, block) =>
    Array.from({ length }, (_, offset) => index - offset).some((start) => canPlaceBlock(tables, block, start)),
  );

const decideCell = (tables: LineTables, index: number): CellState | undefined => {
  const empty = canPlaceEmpty(tables, index);
  const filled = canPlaceFilled(tables, index);
  if (empty && filled) return 'unknown';
  if (filled) return 'filled';
  return empty ? 'empty' : undefined;
};

/**
 * 1行の推論。数字と確定済みの印に矛盾しない置き方をすべて考え、
 * 塗るしかないマス・空にするしかないマスを確定する。
 * 置き方が1つも無いときは undefined（矛盾）を返す。
 */
export const solveLine = (clue: LineClue, line: Line): Line | undefined => {
  const tables = buildLineTables(clue, line);
  const decided = line.map((_, index) => decideCell(tables, index));
  return decided.every((state): state is CellState => state !== undefined) ? decided : undefined;
};

const transpose = (cells: Cells, width: number): Cells =>
  Array.from({ length: width }, (_, col) => cells.map((line) => line[col] ?? 'unknown'));

const solveLines = (clues: ReadonlyArray<LineClue>, cells: Cells): Cells | undefined => {
  const solved = cells.map((line, index) => solveLine(clues[index] ?? [], line));
  return solved.every((line): line is Line => line !== undefined) ? solved : undefined;
};

/** 掃引1回。全行を推論してから全列を推論する */
const sweep = (clues: Clues, cells: Cells): Cells | undefined => {
  const afterRows = solveLines(clues.rows, cells);
  if (afterRows === undefined) return undefined;
  const afterCols = solveLines(clues.cols, transpose(afterRows, clues.cols.length));
  return afterCols === undefined ? undefined : transpose(afterCols, clues.rows.length);
};

const countDetermined = (cells: Cells): number => cells.flat().filter((state) => state !== 'unknown').length;

/**
 * 全体の推論。掃引を、変化がなくなるまでくり返す。
 * 仮置きはしないので、stuck は「推論だけでは解けない」ことを表す。
 */
export const solvePuzzle = (clues: Clues): SolveResult => {
  const total = clues.rows.length * clues.cols.length;
  let cells: Cells = clues.rows.map(() => clues.cols.map(() => 'unknown'));
  let sweeps = 0;
  let determinedInFirstSweep = 0;
  for (;;) {
    const next = sweep(clues, cells);
    if (next === undefined) return { status: 'contradiction', cells, sweeps, determinedInFirstSweep };
    const progressed = countDetermined(next) > countDetermined(cells);
    cells = next;
    if (!progressed) break;
    sweeps += 1;
    determinedInFirstSweep = sweeps === 1 ? countDetermined(cells) : determinedInFirstSweep;
    if (countDetermined(cells) === total) break;
  }
  return { status: countDetermined(cells) === total ? 'solved' : 'stuck', cells, sweeps, determinedInFirstSweep };
};

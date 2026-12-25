/**
 * 行列の位置と危険マス。位置は手数だけから決まる（プレイヤーには反応しない）。
 * 見覚えられて気づいた妖怪だけ、上下左右の隣が危険マスに加わる。
 * 手番ごとの危険マスは、最初に使うときに表にして使い回す（stepTableAt）。
 */
import { isWalkable } from './boar-hour';
import type { HourBoard, ProcessionMember } from './boar-hour';
import { BOARD_SIZE, ORTHOGONAL_OFFSETS, addPosition, isInsideBoard, subtractPosition, toPositionKey } from './position';
import type { Position } from './position';
import { dangerOffsetsOf } from './yokai';
import type { YokaiId } from './yokai';

const pathIndexAt = (member: ProcessionMember, step: number): number => step - member.delay;

/** step 手が済んだ時点の位置。出発前と、道筋を通り抜けたあとは undefined */
export const memberPositionAt = (board: HourBoard, member: ProcessionMember, step: number): Position | undefined =>
  board.path[pathIndexAt(member, step)];

// 進行方向は次に進むマスの向き。道筋の最後のマスでは直前の向きを保つ
const headingAt = (path: ReadonlyArray<Position>, index: number): Position =>
  index + 1 < path.length
    ? subtractPosition(path[index + 1], path[index])
    : subtractPosition(path[index], path[Math.max(index - 1, 0)]);

const uniqueCells = (cells: ReadonlyArray<Position>): ReadonlyArray<Position> => [
  ...new Map(cells.map((cell) => [toPositionKey(cell), cell])).values(),
];

/** step 手が済んだ時点の、1体ぶんの危険マス（入れるマスだけ） */
export const memberDangerCellsAt = (
  board: HourBoard,
  member: ProcessionMember,
  step: number,
  isAlerted: boolean
): ReadonlyArray<Position> => {
  const center = memberPositionAt(board, member, step);
  if (center === undefined) return [];

  const heading = headingAt(board.path, pathIndexAt(member, step));
  const offsets = [...dangerOffsetsOf(member.yokai, { heading, step }), ...(isAlerted ? ORTHOGONAL_OFFSETS : [])];
  return uniqueCells(offsets.map((offset) => addPosition(center, offset))).filter((cell) => isWalkable(board, cell));
};

const isOrthogonallyAdjacent = (a: Position, b: Position): boolean =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

const ALL_CELLS: ReadonlyArray<Position> = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({
  x: index % BOARD_SIZE,
  y: Math.floor(index / BOARD_SIZE),
}));

export const toCellIndex = (position: Position): number => position.y * BOARD_SIZE + position.x;

/**
 * ある手数の時点の、事前計算した表。マスの番号は toCellIndex で引く。
 * 行列はプレイヤーに反応しないので、表は盤面と手数だけから決まる。
 */
export type StepTable = {
  /** 気づかれていなくても危険なマス（1 なら危険） */
  readonly baseDanger: Uint8Array;
  /** そのマスの上下左右の隣にいる妖怪（行列の i 番目なら 1 << i のビット） */
  readonly adjacentMask: Uint8Array;
};

const buildStepTable = (board: HourBoard, step: number): StepTable => {
  const baseDanger = new Uint8Array(ALL_CELLS.length);
  const adjacentMask = new Uint8Array(ALL_CELLS.length);
  board.members.forEach((member, memberIndex) => {
    memberDangerCellsAt(board, member, step, false).forEach((cell) => {
      baseDanger[toCellIndex(cell)] = 1;
    });
    const position = memberPositionAt(board, member, step);
    ALL_CELLS.filter((cell) => position !== undefined && isOrthogonallyAdjacent(cell, position)).forEach((cell) => {
      adjacentMask[toCellIndex(cell)] |= 1 << memberIndex;
    });
  });
  return { baseDanger, adjacentMask };
};

// 盤面ごと・手数ごとに、1度だけ計算して使い回す
const stepTableCache = new WeakMap<HourBoard, Map<number, StepTable>>();

export const stepTableAt = (board: HourBoard, step: number): StepTable => {
  const tables = stepTableCache.get(board) ?? new Map<number, StepTable>();
  stepTableCache.set(board, tables);
  const table = tables.get(step) ?? buildStepTable(board, step);
  tables.set(step, table);
  return table;
};

const toMemberMask = (board: HourBoard, yokaiIds: ReadonlyArray<YokaiId>): number =>
  board.members.reduce((mask, member, index) => (yokaiIds.includes(member.yokai) ? mask | (1 << index) : mask), 0);

// 気づいた妖怪の「上下左右の隣」は、そのマスから見て「隣にその妖怪がいる」ことと同じ
const isDangerIndex = (table: StepTable, cellIndex: number, alertedMask: number): boolean =>
  table.baseDanger[cellIndex] === 1 || (table.adjacentMask[cellIndex] & alertedMask) !== 0;

/** step 手が済んだ時点の、全員ぶんの危険マス（入れるマスだけ）。alerted は気づいている妖怪 */
export const dangerCellsAt = (
  board: HourBoard,
  step: number,
  alerted: ReadonlyArray<YokaiId>
): ReadonlyArray<Position> => {
  const table = stepTableAt(board, step);
  const alertedMask = toMemberMask(board, alerted);
  return ALL_CELLS.filter((cell) => isDangerIndex(table, toCellIndex(cell), alertedMask) && isWalkable(board, cell));
};

export const isDangerAt = (
  board: HourBoard,
  step: number,
  alerted: ReadonlyArray<YokaiId>,
  position: Position
): boolean =>
  isWalkable(board, position) &&
  isDangerIndex(stepTableAt(board, step), toCellIndex(position), toMemberMask(board, alerted));

/** step 手が済んだ時点で、position の上下左右の隣にいる妖怪（行列の順） */
export const adjacentYokaiAt = (board: HourBoard, step: number, position: Position): ReadonlyArray<YokaiId> => {
  const mask = isInsideBoard(position) ? stepTableAt(board, step).adjacentMask[toCellIndex(position)] : 0;
  return board.members.filter((_, index) => (mask & (1 << index)) !== 0).map((member) => member.yokai);
};

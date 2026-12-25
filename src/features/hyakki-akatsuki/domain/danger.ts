/**
 * 妖怪の位置と危険マス。送り狼を除いて、位置は手数だけから決まる（プレイヤーには反応しない）。
 * 見覚えられて気づいた妖怪だけ、上下左右の隣が危険マスに加わる。
 * 手番ごとの危険マスは、最初に使うときに表にして使い回す（stepTableAt）。
 * 送り狼はプレイヤーの動きで位置が決まるので、ここでは扱わない（turn.ts）。
 */
import { isWalkable } from './hour-board';
import type { HourBoard, ProcessionMember } from './hour-board';
import { BOARD_SIZE, ORTHOGONAL_OFFSETS, addPosition, isInsideBoard, subtractPosition, toPositionKey } from './position';
import type { Position } from './position';
import { HI_VISIBLE_PERIOD } from './rules';
import { dangerOffsetsOf, yokaiIndexOf } from './yokai';
import type { YokaiId } from './yokai';

const pathIndexAt = (member: ProcessionMember, step: number): number => step - member.delay;

/** step 手が済んだ時点で、朝日が差している列のうち、いちばん西の列。差していなければ盤の外（BOARD_SIZE） */
export const sunlitFromColumnAt = (board: HourBoard, step: number): number =>
  BOARD_SIZE - Math.max(0, step - (board.turnLimit - board.sunriseTurns)) * (board.sunriseTurns > 0 ? 1 : 0);

/** 朝日の差しているマスか（東の列から順に、1手に1列ずつ広がる） */
export const isSunlitAt = (board: HourBoard, step: number, position: Position): boolean =>
  position.x >= sunlitFromColumnAt(board, step);

// 朝日の差すマスにいる妖怪は、盤の外へ押し出される
const unlessSunlit = (board: HourBoard, step: number, position: Position | undefined): Position | undefined =>
  position === undefined || isSunlitAt(board, step, position) ? undefined : position;

/** step 手が済んだ時点の位置。出発前、道筋を通り抜けたあと、朝日に押し出されたあとは undefined */
export const memberPositionAt = (board: HourBoard, member: ProcessionMember, step: number): Position | undefined =>
  unlessSunlit(board, step, board.path[pathIndexAt(member, step)]);

// 進行方向は次に進むマスの向き。道筋の最後のマスでは直前の向きを保つ
const headingAt = (path: ReadonlyArray<Position>, index: number): Position =>
  index + 1 < path.length
    ? subtractPosition(path[index + 1], path[index])
    : subtractPosition(path[index], path[Math.max(index - 1, 0)]);

const NO_HEADING: Position = { x: 0, y: 0 };

/** 盤面にいる妖怪1体の、ある手数での置き場所 */
export type Placement = {
  readonly yokai: YokaiId;
  readonly position: Position;
  /** 進行方向（辻の妖怪は 0,0） */
  readonly heading: Position;
};

// 辻の妖怪のうち、位置が手数だけから決まるもの（鬼火・天狗）の位置
const tsujiPositionAt = (board: HourBoard, step: number): Position | undefined => {
  const { tsuji } = board;
  if (tsuji === undefined || tsuji.kind === 'okami') return undefined;
  if (tsuji.kind === 'ten') return unlessSunlit(board, step, tsuji.position);
  // 鬼火は偶数手だけ現れる。消えているあいだも周回路を進む
  return step % HI_VISIBLE_PERIOD === 0
    ? unlessSunlit(board, step, tsuji.loop[(tsuji.offset + step) % tsuji.loop.length])
    : undefined;
};

/** step 手が済んだ時点で盤面にいる妖怪（行列の順、そのあと辻の妖怪。送り狼は含まない） */
export const placementsAt = (board: HourBoard, step: number): ReadonlyArray<Placement> => {
  const procession = board.members.flatMap((member): ReadonlyArray<Placement> => {
    const position = memberPositionAt(board, member, step);
    return position === undefined
      ? []
      : [{ yokai: member.yokai, position, heading: headingAt(board.path, pathIndexAt(member, step)) }];
  });
  const tsujiPosition = tsujiPositionAt(board, step);
  return tsujiPosition === undefined || board.tsuji === undefined
    ? procession
    : [...procession, { yokai: board.tsuji.kind, position: tsujiPosition, heading: NO_HEADING }];
};

const uniqueCells = (cells: ReadonlyArray<Position>): ReadonlyArray<Position> => [
  ...new Map(cells.map((cell) => [toPositionKey(cell), cell])).values(),
];

const dangerCellsOf = (board: HourBoard, placement: Placement, step: number, isAlerted: boolean): ReadonlyArray<Position> => {
  const offsets = [
    ...dangerOffsetsOf(placement.yokai, { heading: placement.heading, step }),
    ...(isAlerted ? ORTHOGONAL_OFFSETS : []),
  ];
  return uniqueCells(offsets.map((offset) => addPosition(placement.position, offset))).filter((cell) =>
    isWalkable(board, cell)
  );
};

/** step 手が済んだ時点の、1体ぶんの危険マス（入れるマスだけ）。盤面にいなければ空 */
export const yokaiDangerCellsAt = (
  board: HourBoard,
  yokai: YokaiId,
  step: number,
  isAlerted: boolean
): ReadonlyArray<Position> =>
  placementsAt(board, step)
    .filter((placement) => placement.yokai === yokai)
    .flatMap((placement) => dangerCellsOf(board, placement, step, isAlerted));

const isOrthogonallyAdjacent = (a: Position, b: Position): boolean =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

const ALL_CELLS: ReadonlyArray<Position> = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({
  x: index % BOARD_SIZE,
  y: Math.floor(index / BOARD_SIZE),
}));

export const toCellIndex = (position: Position): number => position.y * BOARD_SIZE + position.x;

/** 妖怪の集まりを1つの数にまとめる（名簿の i 番目なら 1 << i のビット） */
export const toSpeciesMask = (yokaiIds: ReadonlyArray<YokaiId>): number =>
  yokaiIds.reduce((mask, yokai) => mask | (1 << yokaiIndexOf(yokai)), 0);

/**
 * ある手数の時点の、事前計算した表。マスの番号は toCellIndex で引く。
 * 送り狼のほかはプレイヤーに反応しないので、表は盤面と手数だけから決まる。
 */
export type StepTable = {
  /** 気づかれていなくても危険なマス（1 なら危険） */
  readonly baseDanger: Uint8Array;
  /** そのマスの上下左右の隣にいる妖怪（toSpeciesMask と同じビット） */
  readonly adjacentMask: Uint16Array;
};

const buildStepTable = (board: HourBoard, step: number): StepTable => {
  const baseDanger = new Uint8Array(ALL_CELLS.length);
  const adjacentMask = new Uint16Array(ALL_CELLS.length);
  placementsAt(board, step).forEach((placement) => {
    dangerCellsOf(board, placement, step, false).forEach((cell) => {
      baseDanger[toCellIndex(cell)] = 1;
    });
    ALL_CELLS.filter((cell) => isOrthogonallyAdjacent(cell, placement.position)).forEach((cell) => {
      adjacentMask[toCellIndex(cell)] |= 1 << yokaiIndexOf(placement.yokai);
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
  const alertedMask = toSpeciesMask(alerted);
  return ALL_CELLS.filter((cell) => isDangerIndex(table, toCellIndex(cell), alertedMask) && isWalkable(board, cell));
};

export const isDangerAt = (
  board: HourBoard,
  step: number,
  alerted: ReadonlyArray<YokaiId>,
  position: Position
): boolean =>
  isWalkable(board, position) && isDangerIndex(stepTableAt(board, step), toCellIndex(position), toSpeciesMask(alerted));

/** step 手が済んだ時点で、position の上下左右の隣にいる妖怪（行列の順、そのあと辻の妖怪。送り狼は含まない） */
export const adjacentYokaiAt = (board: HourBoard, step: number, position: Position): ReadonlyArray<YokaiId> => {
  const mask = isInsideBoard(position) ? stepTableAt(board, step).adjacentMask[toCellIndex(position)] : 0;
  return placementsAt(board, step)
    .map((placement) => placement.yokai)
    .filter((yokai) => (mask & (1 << yokaiIndexOf(yokai))) !== 0);
};

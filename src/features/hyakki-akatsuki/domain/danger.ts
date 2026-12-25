/**
 * 行列の位置と危険マス。位置は手数だけから決まる（プレイヤーには反応しない）。
 * 見覚えられて気づいた妖怪だけ、上下左右の隣が危険マスに加わる。
 */
import { isWalkable } from './boar-hour';
import type { HourBoard, ProcessionMember } from './boar-hour';
import { ORTHOGONAL_OFFSETS, addPosition, isSamePosition, subtractPosition, toPositionKey } from './position';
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

/** step 手が済んだ時点の、全員ぶんの危険マス。alerted は気づいている妖怪 */
export const dangerCellsAt = (
  board: HourBoard,
  step: number,
  alerted: ReadonlyArray<YokaiId>
): ReadonlyArray<Position> =>
  uniqueCells(
    board.members.flatMap((member) => memberDangerCellsAt(board, member, step, alerted.includes(member.yokai)))
  );

export const isDangerAt = (
  board: HourBoard,
  step: number,
  alerted: ReadonlyArray<YokaiId>,
  position: Position
): boolean => dangerCellsAt(board, step, alerted).some((cell) => isSamePosition(cell, position));

const isOrthogonallyAdjacent = (a: Position, b: Position): boolean =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

/** step 手が済んだ時点で、position の上下左右の隣にいる妖怪（行列の順） */
export const adjacentYokaiAt = (board: HourBoard, step: number, position: Position): ReadonlyArray<YokaiId> =>
  board.members
    .filter((member) => {
      const memberPosition = memberPositionAt(board, member, step);
      return memberPosition !== undefined && isOrthogonallyAdjacent(memberPosition, position);
    })
    .map((member) => member.yokai);

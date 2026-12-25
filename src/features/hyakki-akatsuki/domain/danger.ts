/**
 * 行列の位置と危険マス。どちらも手数だけから決まる（プレイヤーには反応しない）。
 */
import { addPosition, isInsideBoard, isSamePosition } from './position';
import type { Position } from './position';
import type { Procession, YokaiId } from './boar-hour';

const SELF_AND_SURROUNDING: ReadonlyArray<Position> = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => ({ x, y })));

// 妖怪ごとの危険マス（自分の位置からのずれ）。妖怪のいるマスそのものも危険に含める
const DANGER_OFFSETS: Readonly<Record<YokaiId, ReadonlyArray<Position>>> = {
  oni: SELF_AND_SURROUNDING,
};

/** step 手が済んだ時点の行列の位置。道筋を通り抜けたあとは undefined */
export const processionPositionAt = (procession: Procession, step: number): Position | undefined =>
  procession.path[step];

/** step 手が済んだ時点の危険マス（盤面の中だけ） */
export const dangerCellsAt = (procession: Procession, step: number): ReadonlyArray<Position> => {
  const center = processionPositionAt(procession, step);
  return center === undefined
    ? []
    : DANGER_OFFSETS[procession.yokai].map((offset) => addPosition(center, offset)).filter(isInsideBoard);
};

export const isDangerAt = (procession: Procession, step: number, position: Position): boolean =>
  dangerCellsAt(procession, step).some((cell) => isSamePosition(cell, position));

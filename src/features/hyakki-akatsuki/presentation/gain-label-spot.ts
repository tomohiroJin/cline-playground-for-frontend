/**
 * 得点の理由の札を、盤面のどこに置くか。
 * 次の手を選ぶ妨げにならないよう、童のいるマスと上下左右の隣（次に動けるマス）には決して重ねない。
 * そのうえで、妖怪と「×」のマスをなるべく隠さない、童に近い場所を選ぶ。
 */
import { BOARD_SIZE, isInsideBoard, isSamePosition } from '../domain/position';
import type { Position } from '../domain/position';

/** 札の幅（マスの数）。高さは1マス */
export const LABEL_COLUMNS = 2;

export type LabelSpot = {
  /** 札の左端の列と、札の行 */
  readonly column: number;
  readonly row: number;
  /** 童から見て、札が左右のどちら・上下のどちらにあるか（文を童の側へ寄せるため） */
  readonly side: 'left' | 'right';
  readonly level: 'above' | 'below';
};

export type LabelObstacles = {
  readonly yokaiCells: ReadonlyArray<Position>;
  readonly dangerCells: ReadonlyArray<Position>;
};

// 隠したくないものほど重い。離れる重さは、「×」1つを隠すよりは軽い
const COST = { yokai: 10, danger: 3, distance: 1 } as const;

const ROW_OFFSETS = [-1, 1, -2, 2] as const;
const SIDES = ['right', 'left'] as const;

const columnOf = (player: Position, rowOffset: number, side: LabelSpot['side']): number => {
  // 隣の行では、真上・真下のマスを空けて斜めに置く。2行離れていれば、真上・真下にかけてよい
  const gap = Math.abs(rowOffset) === 1 ? 1 : 0;
  return side === 'right' ? player.x + gap : player.x - gap - LABEL_COLUMNS + 1;
};

/** 札が重なるマス */
export const labelCellsOf = ({ column, row }: Pick<LabelSpot, 'column' | 'row'>): ReadonlyArray<Position> =>
  Array.from({ length: LABEL_COLUMNS }, (_, index) => ({ x: column + index, y: row }));

const countCovered = (cells: ReadonlyArray<Position>, targets: ReadonlyArray<Position>): number =>
  cells.filter((cell) => targets.some((target) => isSamePosition(cell, target))).length;

/** 札の置き場所を決める。7×7 の盤面では、童がどこにいても、斜めのどこかが必ず空いている */
export const chooseLabelSpot = (player: Position, { yokaiCells, dangerCells }: LabelObstacles): LabelSpot => {
  const candidates = ROW_OFFSETS.flatMap((rowOffset) =>
    SIDES.map((side) => {
      const spot: LabelSpot = {
        column: columnOf(player, rowOffset, side),
        row: player.y + rowOffset,
        side,
        level: rowOffset < 0 ? 'above' : 'below',
      };
      const cells = labelCellsOf(spot);
      const cost =
        COST.yokai * countCovered(cells, yokaiCells) +
        COST.danger * countCovered(cells, dangerCells) +
        COST.distance * Math.abs(rowOffset);
      return { spot, cells, cost };
    })
  ).filter(({ cells }) => cells.every(isInsideBoard));
  return candidates.reduce((best, candidate) => (candidate.cost < best.cost ? candidate : best)).spot;
};

/** マスの数を、盤面の幅・高さに対する割合（%）にする */
export const toBoardPercent = (cells: number): string => `${(cells / BOARD_SIZE) * 100}%`;

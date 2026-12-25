/**
 * 十字カーソル。キーボードの矢印キーで動かす、選択中のマス。
 */
export type Cursor = {
  readonly row: number;
  readonly col: number;
};

export type Direction = 'up' | 'down' | 'left' | 'right';

type BoardSize = {
  readonly rows: number;
  readonly cols: number;
};

const STEPS: Readonly<Record<Direction, Cursor>> = {
  up: { row: -1, col: 0 },
  down: { row: 1, col: 0 },
  left: { row: 0, col: -1 },
  right: { row: 0, col: 1 },
};

const clamp = (value: number, size: number): number => Math.min(Math.max(value, 0), Math.max(size - 1, 0));

/** 隣のマスへ動かす。盤面の端では止まる */
export const moveCursor = (cursor: Cursor, direction: Direction, size: BoardSize): Cursor => ({
  row: clamp(cursor.row + STEPS[direction].row, size.rows),
  col: clamp(cursor.col + STEPS[direction].col, size.cols),
});

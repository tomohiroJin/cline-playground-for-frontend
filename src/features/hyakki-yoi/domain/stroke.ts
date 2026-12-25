/**
 * なぞり入力の一筆（design.md「操作」）。
 * 最初の1マスの状態で、その一筆の操作（置く・消す）を固定する。
 * 2マス目に動いた方向で、行か列に固定する。
 */
import type { Board, Mark, PlacedMark } from './board';

type Position = { readonly row: number; readonly col: number };

/** 行に沿う（横）か、列に沿う（縦）か */
type Axis = 'row' | 'col';

export type Stroke = {
  /** 一筆を始める前の盤面。なぞっている間は、毎回ここから作り直す */
  readonly base: Board;
  /** いまの一筆を反映した盤面 */
  readonly board: Board;
  readonly tool: PlacedMark;
  /** この一筆で書く印。blank は「消す」 */
  readonly writes: Mark;
  readonly start: Position;
  /** 2マス目に動くまでは決まらない */
  readonly axis: Axis | undefined;
};

const clamp = (value: number, max: number): number => Math.min(Math.max(value, 0), max);

/** 始点から見て、縦より横に大きく動いていれば行に、そうでなければ列に固定する */
const decideAxis = (start: Position, current: Position): Axis | undefined => {
  const rowDistance = Math.abs(current.row - start.row);
  const colDistance = Math.abs(current.col - start.col);
  if (rowDistance === 0 && colDistance === 0) return undefined;
  return colDistance >= rowDistance ? 'row' : 'col';
};

/** いまの位置を、固定した行・列の上に寄せる */
const projectOnAxis = (start: Position, current: Position, axis: Axis | undefined): Position => {
  if (axis === undefined) return start;
  return axis === 'row' ? { row: start.row, col: current.col } : { row: current.row, col: start.col };
};

const isBetween = (value: number, a: number, b: number): boolean => value >= Math.min(a, b) && value <= Math.max(a, b);

/**
 * 一筆の途中のマスに書く印。
 * 置く一筆は何も無いマスにだけ置き、消す一筆は道具と同じ印だけを消す（ほかの印を巻き込まない）。
 */
const writeAlongStroke = (current: Mark, tool: PlacedMark, writes: Mark): Mark => {
  const isTarget = writes === 'blank' ? current === tool : current === 'blank';
  return isTarget ? writes : current;
};

const applyStroke = (stroke: Stroke, end: Position): Board =>
  stroke.base.map((cells, row) =>
    cells.map((mark, col) => {
      const isStart = row === stroke.start.row && col === stroke.start.col;
      const isOnPath = isBetween(row, stroke.start.row, end.row) && isBetween(col, stroke.start.col, end.col);
      if (isStart) return stroke.writes;
      return isOnPath ? writeAlongStroke(mark, stroke.tool, stroke.writes) : mark;
    }),
  );

/** 一筆を始める。最初の1マスが道具と同じ印なら「消す」、そうでなければ「道具の印を置く」に固定する */
export const beginStroke = (board: Board, row: number, col: number, tool: PlacedMark): Stroke => {
  const stroke: Stroke = {
    base: board,
    board,
    tool,
    writes: board[row]?.[col] === tool ? 'blank' : tool,
    start: { row, col },
    axis: undefined,
  };
  return { ...stroke, board: applyStroke(stroke, stroke.start) };
};

/** なぞってマスを移る。始点から移った先まで（固定した行・列の上）に印を書く */
export const extendStroke = (stroke: Stroke, row: number, col: number): Stroke => {
  const current: Position = {
    row: clamp(row, stroke.base.length - 1),
    col: clamp(col, (stroke.base[0]?.length ?? 1) - 1),
  };
  const axis = stroke.axis ?? decideAxis(stroke.start, current);
  return { ...stroke, axis, board: applyStroke(stroke, projectOnAxis(stroke.start, current, axis)) };
};

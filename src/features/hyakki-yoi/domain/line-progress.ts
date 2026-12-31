/**
 * 1行・1列の進み具合。行・列が完成したかと、数字の消し込み（済んだ数字）を求める。
 * どちらも置いた印と数字だけから求め、答えの絵とは照合しない。
 */
import type { Board, Mark } from './board';
import { computeLineClue } from './clues';
import type { Clues, LineClue } from './clues';

type MarkLine = ReadonlyArray<Mark>;

export const getColumn = (board: Board, col: number): MarkLine => board.map((cells) => cells[col] ?? 'blank');

/** 塗りの連なりが、数字とすべて一致したか。×は塗りに数えない */
export const isLineComplete = (clue: LineClue, line: MarkLine): boolean => {
  const actual = computeLineClue(line.map((mark) => mark === 'filled'));
  return actual.length === clue.length && clue.every((run, index) => actual[index] === run);
};

/**
 * 端から数えて、済んだ数字の個数を返す。
 * 端か×（か、済んだ連なりの直後の1マス）から始まる連なりは、左の境が決まっているので、次の数字に当たる。
 * その長さが数字と同じなら済み。短い・何も置いていないマスに当たる、のどちらかで止める。
 */
const countDoneFromStart = (clue: LineClue, line: MarkLine): number => {
  let position = 0;
  let done = 0;
  while (done < clue.length) {
    while (line[position] === 'crossed') position += 1;
    if (line[position] !== 'filled') break;
    let end = position;
    while (line[end] === 'filled') end += 1;
    if (end - position !== clue[done]) break;
    done += 1;
    // 済んだ連なりの直後の1マスは、必ず空く
    position = end + 1;
  }
  return done;
};

/**
 * 数字の消し込み。数字ごとに、済んだ（その連なりを塗り終えた）と分かるかを返す。
 * 行・列が完成していればすべて済み。そうでなければ、両端から確かに言える分だけを済みにする。
 */
export const findDoneRuns = (clue: LineClue, line: MarkLine): ReadonlyArray<boolean> => {
  if (isLineComplete(clue, line)) return clue.map(() => true);
  const fromStart = countDoneFromStart(clue, line);
  const fromEnd = countDoneFromStart([...clue].reverse(), [...line].reverse());
  return clue.map((_, index) => index < fromStart || index >= clue.length - fromEnd);
};

/** 盤の1行か1列 */
export type BoardLine = {
  readonly axis: 'row' | 'col';
  readonly index: number;
};

/** そろった（塗りが数字と一致した）行・列。数字が 0 の行・列は、何も塗っていなければそろっている */
export const listCompleteLines = (clues: Clues, board: Board): ReadonlyArray<BoardLine> => [
  ...clues.rows.flatMap((clue, index) => (isLineComplete(clue, board[index] ?? []) ? [{ axis: 'row', index } as const] : [])),
  ...clues.cols.flatMap((clue, index) => (isLineComplete(clue, getColumn(board, index)) ? [{ axis: 'col', index } as const] : [])),
];

/** after のうち、before に無かった行・列 */
export const findNewLines = (before: ReadonlyArray<BoardLine>, after: ReadonlyArray<BoardLine>): ReadonlyArray<BoardLine> =>
  after.filter(({ axis, index }) => !before.some((line) => line.axis === axis && line.index === index));

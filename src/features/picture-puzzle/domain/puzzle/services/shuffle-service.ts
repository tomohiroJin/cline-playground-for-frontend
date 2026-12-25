/**
 * シャッフルサービス
 *
 * パズルボードのピースをランダムにシャッフルする。
 * スライドパズルの制約に従い、合法手のみで移動する（だから必ず解ける）。
 */
import { assert } from '../../../../../shared/utils/assert';
import { PuzzleBoardState } from '../aggregates/puzzle-board';
import { movePieceTo } from '../entities/puzzle-piece';
import { getAdjacentPositions, isPositionEqual } from '../value-objects/grid-position';
import { GridPosition } from '../../geometry';

/** シャッフルを打ち切る手数の上限（分割数² × この値）。偏った乱数でも必ず終わらせるため */
const MAX_WALK_FACTOR = 500;

/** シャッフルの条件 */
export interface ShuffleOptions {
  /**
   * 正しい位置に残ってよいピースの割合（0〜1）。
   * 指定すると、moves 回動かした後も、この割合以下に崩れるまで続ける。
   */
  readonly maxCorrectRatio?: number;
}

/**
 * パズルボードをシャッフルする
 *
 * 空白を隣へ動かすことを繰り返す。直前の手をそのまま戻す動きは選ばない。
 *
 * @param board 初期状態のボード
 * @param moves シャッフルの移動回数（maxCorrectRatio 指定時は最低回数）
 * @param rng 乱数生成器（0以上1未満を返す関数）
 * @param options 崩れ具合の条件
 * @returns シャッフル済みのボード状態
 */
export const shufflePuzzle = (
  board: PuzzleBoardState,
  moves: number,
  rng: () => number,
  options: ShuffleOptions = {}
): PuzzleBoardState => {
  assert(board.pieces.length > 0, 'pieces array must not be empty');
  assert(board.division > 0, 'division must be greater than 0');

  const { division } = board;
  const cellOf = (p: GridPosition): number => p.row * division + p.col;

  // 各マスに今あるピースの添字。大きい盤面でも1手を定数時間で動かすため、配置だけを先に求める
  const occupants: number[] = [];
  board.pieces.forEach((piece, index) => {
    occupants[cellOf(piece.currentPosition)] = index;
  });
  const isCorrect = (pieceIndex: number, cell: number): boolean =>
    cellOf(board.pieces[pieceIndex].correctPosition) === cell;

  const tileCount = board.pieces.filter(p => !p.isEmpty).length;
  let correctCount = board.pieces.filter(
    p => !p.isEmpty && isPositionEqual(p.currentPosition, p.correctPosition)
  ).length;
  let emptyPos: GridPosition = { ...board.emptyPosition };
  let previousEmpty: GridPosition | null = null;

  const maxCorrectCount = Math.floor((options.maxCorrectRatio ?? 1) * tileCount);
  const maxWalk = Math.max(moves, division * division * MAX_WALK_FACTOR);

  for (let i = 0; i < maxWalk && (i < moves || correctCount > maxCorrectCount); i++) {
    const last = previousEmpty;
    const candidates = getAdjacentPositions(emptyPos, division).filter(
      p => !last || !isPositionEqual(p, last)
    );
    // 1×1 など動かす先が無い盤面
    if (candidates.length === 0) break;

    const target = candidates[Math.floor(rng() * candidates.length)];
    const from = cellOf(target);
    const to = cellOf(emptyPos);
    const moved = occupants[from];
    if (isCorrect(moved, from)) correctCount--;
    if (isCorrect(moved, to)) correctCount++;
    [occupants[from], occupants[to]] = [occupants[to], moved];

    previousEmpty = emptyPos;
    emptyPos = target;
  }

  const pieces = [...board.pieces];
  occupants.forEach((pieceIndex, cell) => {
    pieces[pieceIndex] = movePieceTo(board.pieces[pieceIndex], {
      row: Math.floor(cell / division),
      col: cell % division,
    });
  });

  return {
    ...board,
    pieces,
    emptyPosition: emptyPos,
    moveCount: 0,
    // moves が少ないと、完成状態に戻ることがある
    isCompleted: correctCount === tileCount,
  };
};

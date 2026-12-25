/**
 * パズル初期化ユースケース
 *
 * パズルの生成 → シャッフル → 初期状態の返却を行う。
 */
import { createPuzzleBoard, PuzzleBoardState } from '../../domain/puzzle/aggregates/puzzle-board';
import { shufflePuzzle } from '../../domain/puzzle/services/shuffle-service';
import {
  calculateShuffleMoves,
  createDivision,
  getMaxInitialCorrectRatio,
} from '../../domain/puzzle/value-objects/division';
import { createSeededRng } from '../../domain/puzzle/value-objects/seed';

/** シャッフル後に完成状態だった場合の最大再試行回数 */
const MAX_RESHUFFLE_ATTEMPTS = 10;

/**
 * 最低回数に足すばらつきの幅。
 * 2×2 は戻る手を除くと一方向に回るだけ（12手で一周）なので、回数を変えないと配置が2通りになる
 */
const MIN_EXTRA_MOVES = 12;

/** パズル初期化オプション */
export interface InitializePuzzleOptions {
  /** 日付シード等。指定時は決定的シャッフル（同一シード→同一配置） */
  readonly seed?: number;
  /** シャッフルの最低回数の上書き（テスト用） */
  readonly shuffleMovesOverride?: number;
}

/**
 * パズルを初期化する。
 *
 * 正しい位置に残るピースが難易度ごとの上限以下になるまでシャッフルする。
 * シャッフルの上限手数までに崩れきらなかった場合は、別の乱数でやり直す。
 * seed 指定時は試行番号を加味した決定的 rng を使い、同一シードで必ず同一配置になる。
 *
 * @param division 分割数
 * @param options seed / shuffleMovesOverride
 * @returns シャッフル済みのパズルボード状態（必ず未完成）
 */
export const initializePuzzle = (
  division: number,
  options?: InitializePuzzleOptions
): PuzzleBoardState => {
  // 分割数を値オブジェクトのファクトリで検証し、有効な分割数のみ許可する
  const validDivision = createDivision(division);
  const board = createPuzzleBoard(validDivision);
  const minMoves = options?.shuffleMovesOverride ?? calculateShuffleMoves(validDivision);
  const maxCorrectRatio = getMaxInitialCorrectRatio(validDivision);
  const seed = options?.seed;

  const shuffle = (attempt: number): PuzzleBoardState => {
    // seed 指定時は試行ごとに決定的 rng を派生（再シャッフルも再現可能にする）
    const rng = seed !== undefined ? createSeededRng(seed + attempt) : Math.random;
    const extraMoves = Math.floor(rng() * Math.max(MIN_EXTRA_MOVES, minMoves));
    return shufflePuzzle(board, minMoves + extraMoves, rng, { maxCorrectRatio });
  };

  let shuffled = shuffle(0);
  for (let attempt = 1; attempt <= MAX_RESHUFFLE_ATTEMPTS && shuffled.isCompleted; attempt++) {
    shuffled = shuffle(attempt);
  }
  return shuffled;
};

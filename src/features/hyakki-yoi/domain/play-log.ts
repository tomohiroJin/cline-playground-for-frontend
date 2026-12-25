/**
 * 面白さの判定用のプレイログ（design.md 6章）。
 * 「見立てに正解した時点の塗り進み具合の中央値が 40〜85%」を測るための記録。
 */

/** 見立て1回の記録 */
export type MitateRecord = {
  readonly puzzleId: string;
  /** 見立てで選んだ妖怪の id */
  readonly guessedId: string;
  readonly correct: boolean;
  /** 見立てた時点の塗り進み具合（0〜1） */
  readonly progress: number;
};

/** 見立てに正解した時点の塗り進み具合の中央値。正解の記録が無ければ undefined */
export const computeMedianHitProgress = (records: ReadonlyArray<MitateRecord>): number | undefined => {
  const sorted = records
    .filter((record) => record.correct)
    .map((record) => record.progress)
    .sort((a, b) => a - b);
  const upper = sorted[Math.floor(sorted.length / 2)];
  const lower = sorted[Math.floor((sorted.length - 1) / 2)];
  return upper === undefined || lower === undefined ? undefined : (upper + lower) / 2;
};

/**
 * 「本日の一枚」の記録
 *
 * 日付は利用者の地域の日付を 'YYYYMMDD' で表す。
 */
import { PuzzleRank, PuzzleScore, compareRank } from '../types';

/** ある日の「本日の一枚」の成績 */
export interface DailyRecord {
  /** 出題日（YYYYMMDD） */
  readonly date: string;
  readonly imageId: string;
  readonly division: number;
  readonly bestScore: number;
  readonly bestRank: PuzzleRank;
  readonly bestTime: number;
  readonly bestMoves: number;
  readonly clearCount: number;
}

/** その日の記録に、今回のクリアを重ねる（項目ごとに最良値を残す） */
export const mergeDailyClear = (
  existing: DailyRecord | undefined,
  clear: { readonly date: string; readonly imageId: string; readonly score: PuzzleScore }
): DailyRecord => {
  const { date, imageId, score } = clear;
  const current: DailyRecord = {
    date,
    imageId,
    division: score.division,
    bestScore: score.totalScore,
    bestRank: score.rank,
    bestTime: score.elapsedTime,
    bestMoves: score.moveCount,
    clearCount: 1,
  };
  if (!existing) return current;

  return {
    ...current,
    bestScore: Math.max(existing.bestScore, current.bestScore),
    bestRank:
      compareRank(existing.bestRank, current.bestRank) > 0 ? existing.bestRank : current.bestRank,
    bestTime: Math.min(existing.bestTime, current.bestTime),
    bestMoves: Math.min(existing.bestMoves, current.bestMoves),
    clearCount: existing.clearCount + 1,
  };
};

/** 前の日の日付（YYYYMMDD）。夏時間の影響を受けないよう UTC の暦で計算する */
const previousDate = (date: string): string => {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(4, 6));
  const day = Number(date.slice(6, 8));
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10).replace(/-/g, '');
};

/**
 * 連続して解いた日数を数える。
 * 今日がまだでも、昨日まで続いていればその日数を返す（今日解けば伸びる）。
 */
export const calculateDailyStreak = (
  records: readonly DailyRecord[],
  today: string
): number => {
  const cleared = new Set(records.map(r => r.date));
  let date = cleared.has(today) ? today : previousDate(today);
  let streak = 0;
  while (cleared.has(date)) {
    streak++;
    date = previousDate(date);
  }
  return streak;
};

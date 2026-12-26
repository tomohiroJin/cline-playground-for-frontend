import { calculateDailyStreak, mergeDailyClear } from '../../domain/daily/daily-record';
import { PuzzleScore } from '../../domain/types';
import { DailyRecordStorage } from '../ports/storage-port';

/** 記録する「本日の一枚」のクリア */
export interface DailyClear {
  /** 出題日（YYYYMMDD）。日付をまたいで解いても、始めた日の記録になる */
  readonly date: string;
  readonly imageId: string;
  readonly score: PuzzleScore;
}

/**
 * 「本日の一枚」のクリアを記録し、連続日数を返す
 */
export const recordDailyClear = (
  clear: DailyClear,
  storage: DailyRecordStorage
): { streak: number } => {
  const existing = storage.getAll().find(r => r.date === clear.date);
  storage.save(mergeDailyClear(existing, clear));
  return { streak: calculateDailyStreak(storage.getAll(), clear.date) };
};

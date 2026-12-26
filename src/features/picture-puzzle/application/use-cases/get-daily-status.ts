import { calculateDailyStreak, DailyRecord } from '../../domain/daily/daily-record';
import { dateStringToSeed } from '../../domain/puzzle/value-objects/seed';
import { Theme } from '../../domain/types';
import { DailyRecordStorage } from '../ports/storage-port';
import { DailyPuzzle, selectDailyPuzzle } from './select-daily-puzzle';

/** ある日の「本日の一枚」の状況 */
export interface DailyStatus {
  readonly puzzle: DailyPuzzle;
  /** その日の成績（まだ解いていなければ undefined） */
  readonly record?: DailyRecord;
  readonly streak: number;
}

/**
 * 「本日の一枚」の出題と、挑戦済みかどうか・連続日数をまとめて返す
 *
 * @param today 今日の日付（YYYYMMDD）
 */
export const getDailyStatus = (
  themes: readonly Theme[],
  today: string,
  storage: DailyRecordStorage
): DailyStatus => {
  const records = storage.getAll();
  return {
    puzzle: selectDailyPuzzle(themes, dateStringToSeed(today)),
    record: records.find(r => r.date === today),
    streak: calculateDailyStreak(records, today),
  };
};

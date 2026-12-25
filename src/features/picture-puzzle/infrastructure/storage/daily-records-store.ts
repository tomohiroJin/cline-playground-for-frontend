/**
 * 「本日の一枚」の記録ストア — DailyRecordStorage ポートの localStorage 実装
 */
import { DailyRecord } from '../../domain/daily/daily-record';
import { DailyRecordStorage } from '../../application/ports/storage-port';
import { readLocalStorage, writeLocalStorage } from './local-storage-adapter';

const DAILY_RECORDS_KEY = 'puzzle_daily_records';

/** 壊れた値で日数の計算や表示が落ちないよう、使う項目だけ確かめる */
const isDailyRecord = (value: unknown): value is DailyRecord => {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Partial<Record<keyof DailyRecord, unknown>>;
  return (
    typeof r.date === 'string' &&
    /^\d{8}$/.test(r.date) &&
    typeof r.imageId === 'string' &&
    typeof r.bestRank === 'string' &&
    [r.division, r.bestScore, r.bestTime, r.bestMoves, r.clearCount].every(Number.isFinite)
  );
};

/** localStorage ベースの「本日の一枚」記録ストレージ */
export class LocalDailyRecordStorage implements DailyRecordStorage {
  getAll(): DailyRecord[] {
    return readLocalStorage<unknown[]>(DAILY_RECORDS_KEY, []).filter(isDailyRecord);
  }

  save(record: DailyRecord): void {
    const others = this.getAll().filter(r => r.date !== record.date);
    writeLocalStorage(DAILY_RECORDS_KEY, [...others, record]);
  }
}

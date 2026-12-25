/**
 * KEYS & ARMS — ゲームストレージリポジトリ
 * ハイスコアと遊んだ記録の永続化を抽象化し、副作用を隔離する。
 */

import type { GameStorageRepository } from '../application/ports/storage';
import { EMPTY_RECORDS } from '../domain/records';
import type { GameRecords } from '../domain/records';

/** ハイスコアのキー（元の HTML 版と同じ） */
const STORAGE_KEY = 'kaG';
/** 遊んだ記録のキー */
const RECORDS_KEY = 'kaG-records';

/** 0以上の整数だけを通す。それ以外は 0 */
const toCount = (value: unknown): number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;

/** 保存された文字列を記録に直す。読めない項目は空の値にする */
function parseRecords(raw: string | null): GameRecords {
  const value: unknown = raw === null ? null : JSON.parse(raw);
  if (typeof value !== 'object' || value === null) return EMPTY_RECORDS;
  const saved: { [K in keyof GameRecords]?: unknown } = value;
  return {
    bestLoop: toCount(saved.bestLoop),
    trueEnd: saved.trueEnd === true,
    noDamageLoops: toCount(saved.noDamageLoops),
    maxCombo: toCount(saved.maxCombo),
  };
}

/** localStorage を使用した実装（本番用） */
export function createLocalStorageRepository(): GameStorageRepository {
  return {
    getHighScore(): number {
      try {
        return parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10) || 0;
      } catch {
        return 0;
      }
    },
    setHighScore(score: number): void {
      try {
        localStorage.setItem(STORAGE_KEY, String(score));
      } catch {
        // ストレージが利用不可の場合は無視
      }
    },
    getRecords(): GameRecords {
      try {
        return parseRecords(localStorage.getItem(RECORDS_KEY));
      } catch {
        return EMPTY_RECORDS;
      }
    },
    setRecords(records: GameRecords): void {
      try {
        localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
      } catch {
        // ストレージが利用不可の場合は無視
      }
    },
  };
}

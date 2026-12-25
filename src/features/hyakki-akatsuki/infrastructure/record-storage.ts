/**
 * 図鑑と記録を localStorage に置く。
 * 壊れた値は捨てて、初期状態に戻す。読めない・書けない環境でも、ゲームは止めない。
 */
import { INITIAL_RECORD, parseRecord } from '../application/record';
import type { RecordRepository } from '../application/record';

/** ゲームの保存キー（判定用のログは、この配下の `:play-log`） */
export const RECORD_KEY = 'hyakki-akatsuki:v1';

export const recordStorage: RecordRepository = {
  load: () => {
    try {
      const raw = localStorage.getItem(RECORD_KEY);
      if (raw === null) return INITIAL_RECORD;
      const record = parseRecord(JSON.parse(raw));
      // 壊れた値は残さない
      if (record === undefined) localStorage.removeItem(RECORD_KEY);
      return record ?? INITIAL_RECORD;
    } catch {
      try {
        localStorage.removeItem(RECORD_KEY);
      } catch {
        // 消せない環境でも、初期状態として続ける
      }
      return INITIAL_RECORD;
    }
  },
  save: (record) => {
    try {
      localStorage.setItem(RECORD_KEY, JSON.stringify(record));
    } catch {
      // 保存できない環境（容量切れ、保存の禁止）でも、ゲームは止めない
    }
  },
};

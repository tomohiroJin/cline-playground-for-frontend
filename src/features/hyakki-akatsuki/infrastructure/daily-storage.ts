/**
 * 日替わりの記録を localStorage に置く。
 * 壊れた値は捨てて、空の記録に戻す。読めない・書けない環境でも、ゲームは止めない。
 */
import { parseDaily } from '../application/daily';
import type { DailyRepository } from '../application/daily';

/** ゲームの保存キー `hyakki-akatsuki:v1` の配下 */
export const DAILY_KEY = 'hyakki-akatsuki:v1:daily';

const discard = (): void => {
  try {
    localStorage.removeItem(DAILY_KEY);
  } catch {
    // 消せない環境でも、空の記録として続ける
  }
};

export const dailyStorage: DailyRepository = {
  load: () => {
    try {
      const raw = localStorage.getItem(DAILY_KEY);
      if (raw === null) return {};
      const record = parseDaily(JSON.parse(raw));
      // 壊れた値は残さない
      if (record === undefined) discard();
      return record ?? {};
    } catch {
      discard();
      return {};
    }
  },
  save: (record) => {
    try {
      localStorage.setItem(DAILY_KEY, JSON.stringify(record));
    } catch {
      // 保存できない環境（容量切れ、保存の禁止）でも、ゲームは止めない
    }
  },
};

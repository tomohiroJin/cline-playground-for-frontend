/**
 * 通算の成績リポジトリ
 *
 * 累計で数える実績（プレイ回数・累計正解数・集めたチームタイプ）の判定に用いる。
 */
import { sumHistory } from '../../domain/achievement';
import type { GameHistoryEntry, LifetimeTotals } from '../../domain/types';
import type { StoragePort } from './storage-port';

const STORAGE_KEY = 'aqs_lifetime_totals';

const isLifetimeTotals = (data: unknown): data is LifetimeTotals => {
  if (typeof data !== 'object' || data === null) return false;
  const { playCount, totalCorrect, teamTypeIds } = data as Partial<Record<keyof LifetimeTotals, unknown>>;
  return Number.isFinite(playCount) && Number.isFinite(totalCorrect) && Array.isArray(teamTypeIds);
};

export class LifetimeTotalsRepository {
  constructor(private readonly storage: StoragePort) {}

  /**
   * 通算の成績を読み込む
   *
   * @param history 今ある履歴。保存がまだ無い（または読めない）ときだけ、この合計を初期値にする
   */
  load(history: readonly GameHistoryEntry[]): LifetimeTotals {
    const data = this.storage.get<unknown>(STORAGE_KEY);
    return isLifetimeTotals(data) ? data : sumHistory(history);
  }

  /** 通算の成績を保存する */
  save(totals: LifetimeTotals): void {
    this.storage.set(STORAGE_KEY, totals);
  }
}

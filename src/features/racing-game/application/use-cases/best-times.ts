// 自由対戦のベストタイム（コース・周回数・速さの設定ごと）

import type { StoragePort } from '../ports/storage-port';

const GAME_ID = 'racing';

/** ベストタイムの枠。どれもメニューの選択肢の番号か値 */
export interface BestTimeSlot {
  readonly course: number;
  readonly laps: number;
  readonly speed: number;
}

export interface BestTimes {
  /** 今の設定で走った記録（ms）。無ければ 0 */
  readonly current: number;
  /** 速さを区別せずに残していた頃の記録（ms）。どの速さで走ったかは分からない。無ければ 0 */
  readonly legacy: number;
}

const legacyKey = ({ course, laps }: BestTimeSlot): string => `c${course}-l${laps}`;
const slotKey = (slot: BestTimeSlot): string => `${legacyKey(slot)}-s${slot.speed}`;

/** 以前の記録は書き換えず、別の枠として読む */
export const loadBestTimes = async (storage: StoragePort, slot: BestTimeSlot): Promise<BestTimes> => {
  const [current, legacy] = await Promise.all(
    [slotKey(slot), legacyKey(slot)].map(key => storage.getHighScore(GAME_ID, key, 'asc')),
  );
  return { current, legacy };
};

/** 完走したタイムを、走った速さの枠に残す */
export const saveRaceTime = (storage: StoragePort, slot: BestTimeSlot, timeMs: number): Promise<void> =>
  storage.saveScore(GAME_ID, timeMs, slotKey(slot));

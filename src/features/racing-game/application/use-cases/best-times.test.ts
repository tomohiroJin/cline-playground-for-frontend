// 自由対戦のベストタイムのテスト（保存は本物の localStorage を使う）

import { loadBestTimes, saveRaceTime } from './best-times';
import { createLocalStorageRepository } from '../../infrastructure/storage/score-repository';

const storage = createLocalStorageRepository();
const slot = { course: 0, laps: 3, speed: 1 };
const LEGACY_KEY = 'game_score_racing_c0-l3';

describe('自由対戦のベストタイム', () => {
  beforeEach(() => localStorage.clear());

  it('速さの設定ごとに分けて、速い方を残す', async () => {
    await saveRaceTime(storage, slot, 50_000);
    await saveRaceTime(storage, slot, 60_000);
    await saveRaceTime(storage, { ...slot, speed: 2 }, 30_000);
    expect(await loadBestTimes(storage, slot)).toEqual({ current: 50_000, legacy: 0 });
    expect(await loadBestTimes(storage, { ...slot, speed: 2 })).toEqual({ current: 30_000, legacy: 0 });
    expect(await loadBestTimes(storage, { ...slot, speed: 0 })).toEqual({ current: 0, legacy: 0 });
  });

  it('以前の記録は、どの速さでも別の枠として読め、新しい記録を残しても書き換わらない', async () => {
    const old = JSON.stringify([{ score: 40_000, timestamp: 1, difficulty: 'c0-l3' }]);
    localStorage.setItem(LEGACY_KEY, old);
    await saveRaceTime(storage, slot, 35_000);
    expect(await loadBestTimes(storage, slot)).toEqual({ current: 35_000, legacy: 40_000 });
    expect(await loadBestTimes(storage, { ...slot, speed: 0 })).toEqual({ current: 0, legacy: 40_000 });
    expect(localStorage.getItem(LEGACY_KEY)).toBe(old);
  });
});

// campaign-progress-repository の単体テスト

import { createInitialProgress, getBestRecord, updateBestRecord, unlockNextStage } from '../../domain/race/campaign-progress';
import type { StorageLike } from './campaign-progress-repository';
import { createCampaignProgressRepository } from './campaign-progress-repository';

const createMockStorage = (initial: Record<string, string> = {}): StorageLike & { _data: Record<string, string> } => {
  const data = { ...initial };
  return {
    _data: data,
    getItem(key: string) { return data[key] ?? null; },
    setItem(key: string, value: string) { data[key] = value; },
    removeItem(key: string) { delete data[key]; },
  };
};

describe('campaign-progress-repository', () => {
  it('未保存ならデフォルト進捗を返す', () => {
    const repo = createCampaignProgressRepository(createMockStorage());
    expect(repo.load()).toEqual(createInitialProgress());
  });

  it('保存→読み込みでラウンドトリップする', () => {
    const storage = createMockStorage();
    const repo = createCampaignProgressRepository(storage);
    let progress = createInitialProgress();
    progress = updateBestRecord(progress, 1, { bestTimeSec: 50, rank: 'GOLD' });
    progress = unlockNextStage(progress, 1);
    repo.save(progress);
    expect(repo.load()).toEqual(progress);
  });

  it('不正な JSON はデフォルトにフォールバック', () => {
    const storage = createMockStorage({ 'racing-campaign-progress-v1': '{not json' });
    const repo = createCampaignProgressRepository(storage);
    expect(repo.load()).toEqual(createInitialProgress());
  });

  it('スキーマ違反（version 不一致）でデフォルトにフォールバック', () => {
    const storage = createMockStorage({
      'racing-campaign-progress-v1': JSON.stringify({ version: 999, records: {}, highestUnlocked: 1 }),
    });
    const repo = createCampaignProgressRepository(storage);
    expect(repo.load()).toEqual(createInitialProgress());
  });

  it('records が欠けている場合フォールバック', () => {
    const storage = createMockStorage({
      'racing-campaign-progress-v1': JSON.stringify({ version: 1, highestUnlocked: 1 }),
    });
    const repo = createCampaignProgressRepository(storage);
    expect(repo.load()).toEqual(createInitialProgress());
  });

  it('clear で消去できる', () => {
    const storage = createMockStorage();
    const repo = createCampaignProgressRepository(storage);
    repo.save(createInitialProgress());
    repo.clear();
    expect(storage._data['racing-campaign-progress-v1']).toBeUndefined();
  });

  describe('以前の形の保存データ', () => {
    /** ルートごとの記録と HARD の記録が無かった頃の保存 */
    const legacy = (records: Record<number, unknown> = {}) => createMockStorage({
      'racing-campaign-progress-v1': JSON.stringify({
        version: 1,
        records: { ...createInitialProgress().records, ...records },
        highestUnlocked: 8,
      }),
    });

    it('分岐ステージの記録は、必ず走っていた A ルートの記録になる', () => {
      const progress = createCampaignProgressRepository(legacy({
        1: { bestTimeSec: 40, rank: 'GOLD' },
        3: { bestTimeSec: 60, rank: 'SILVER' },
      })).load();
      expect(progress.highestUnlocked).toBe(8);
      expect(progress.records[1]).toEqual({ bestTimeSec: 40, rank: 'GOLD' });
      expect(getBestRecord(progress.records[3])).toEqual({ bestTimeSec: 60, rank: 'SILVER' });
      expect(getBestRecord(progress.records[3], 'a')).toEqual({ bestTimeSec: 60, rank: 'SILVER' });
      expect(getBestRecord(progress.records[3], 'b')).toBeUndefined();
    });

    it('HARD は未クリアから始まる', () => {
      expect(createCampaignProgressRepository(legacy()).load().hardRecords)
        .toEqual(createInitialProgress().hardRecords);
    });
  });

  it('ルートごとの記録と HARD の記録を保存・復元できる', () => {
    const repo = createCampaignProgressRepository(createMockStorage());
    let progress = updateBestRecord(createInitialProgress(), 3, { bestTimeSec: 60, rank: 'SILVER', chosenBranch: 'b' });
    progress = updateBestRecord(progress, 3, { bestTimeSec: 55, rank: 'GOLD', chosenBranch: 'a' }, 'HARD');
    repo.save(progress);
    expect(repo.load()).toEqual(progress);
  });

  it('HARD の記録だけが壊れていれば、NORMAL の進捗は残す', () => {
    const { hardRecords: _hard, ...normal } = updateBestRecord(createInitialProgress(), 1, { bestTimeSec: 40, rank: 'GOLD' });
    const repo = createCampaignProgressRepository(createMockStorage({
      'racing-campaign-progress-v1': JSON.stringify({ version: 1, ...normal, hardRecords: { 1: { rank: 'PLATINUM' } } }),
    }));
    expect(repo.load().records[1].bestTimeSec).toBe(40);
    expect(repo.load().hardRecords).toEqual(createInitialProgress().hardRecords);
  });

  it('chosenBranch を保存・復元できる', () => {
    const storage = createMockStorage();
    const repo = createCampaignProgressRepository(storage);
    let progress = createInitialProgress();
    progress = updateBestRecord(progress, 3, { bestTimeSec: 60, rank: 'SILVER', chosenBranch: 'b' });
    repo.save(progress);
    expect(repo.load().records[3].chosenBranch).toBe('b');
  });
});

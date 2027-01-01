/**
 * ゲーム記録システムのテスト
 */
import {
  STORAGE_KEYS,
  addKnownRecord,
  createRecord,
  loadKnownRecords,
  loadSeenTips,
  loadBestRecords,
  loadClassBests,
  saveDeepestRecord,
  saveSeenTips,
  saveBestRecords,
  isBestRecord,
  updateBestRecord,
  saveRecord,
  setRecordStorageProvider,
  resetRecordStorageProvider,
} from '../infrastructure/storage/record-storage';
import { PlayerClass } from '../domain/types/player';
import { Rating } from '../domain/types/game-state';
import { StorageProvider } from '../infrastructure/storage/storage-provider';

describe('record', () => {
  // テスト前にローカルストレージをクリア
  beforeEach(() => {
    localStorage.clear();
    resetRecordStorageProvider();
  });

  describe('STORAGE_KEYS', () => {
    test('ストレージキーが正しく設定されていること', () => {
      expect(STORAGE_KEYS.BEST_RECORDS).toBe('ipne_best_records');
      expect(STORAGE_KEYS.TUTORIAL_COMPLETED).toBe('ipne_tutorial_completed');
    });
  });

  describe('読んだ調査記録', () => {
    test('読むたびに加わり、同じものは重ならないこと', () => {
      expect(loadKnownRecords()).toEqual([]);
      addKnownRecord('1-1');
      addKnownRecord('2-3');
      addKnownRecord('1-1');
      expect(loadKnownRecords()).toEqual(['1-1', '2-3']);
    });

    test('壊れた値や、知らない ID は無視すること', () => {
      localStorage.setItem(STORAGE_KEYS.SURVEY_RECORDS, 'invalid json');
      expect(loadKnownRecords()).toEqual([]);
      localStorage.setItem(STORAGE_KEYS.SURVEY_RECORDS, JSON.stringify(['1-1', 3, '9-9', '1-1']));
      expect(loadKnownRecords()).toEqual(['1-1']);
    });

    test('見せた手がかりを覚えること', () => {
      saveSeenTips(['windup']);
      expect(loadSeenTips()).toEqual(['windup']);
    });
  });

  describe('createRecord', () => {
    test('ゲーム記録を作成すること', () => {
      const record = createRecord(120000, Rating.S, PlayerClass.WARRIOR);

      expect(record.time).toBe(120000);
      expect(record.rating).toBe(Rating.S);
      expect(record.playerClass).toBe(PlayerClass.WARRIOR);
      expect(record.date).toBeDefined();
    });

    test('日付がISO形式であること', () => {
      const record = createRecord(120000, Rating.S, PlayerClass.WARRIOR);
      const dateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

      expect(record.date).toMatch(dateRegex);
    });
  });

  describe('loadBestRecords', () => {
    test('記録がない場合は空オブジェクトを返すこと', () => {
      const records = loadBestRecords();
      expect(records).toEqual({});
    });

    test('保存された記録を読み込むこと', () => {
      const testRecord = {
        [PlayerClass.WARRIOR]: {
          time: 100000,
          rating: Rating.S,
          playerClass: PlayerClass.WARRIOR,
          date: '2024-01-01T00:00:00.000Z',
        },
      };
      localStorage.setItem(STORAGE_KEYS.BEST_RECORDS, JSON.stringify(testRecord));

      const records = loadBestRecords();
      expect(records[PlayerClass.WARRIOR]?.time).toBe(100000);
    });

    test('不正なJSONの場合は空オブジェクトを返すこと', () => {
      localStorage.setItem(STORAGE_KEYS.BEST_RECORDS, 'invalid json');

      const records = loadBestRecords();
      expect(records).toEqual({});
    });
  });

  describe('saveBestRecords', () => {
    test('記録を保存すること', () => {
      const records = {
        [PlayerClass.WARRIOR]: {
          time: 100000,
          rating: Rating.S,
          playerClass: PlayerClass.WARRIOR,
          date: '2024-01-01T00:00:00.000Z',
        },
      };

      saveBestRecords(records);

      const stored = localStorage.getItem(STORAGE_KEYS.BEST_RECORDS);
      expect(stored).toBeTruthy();
      expect(JSON.parse(stored!)[PlayerClass.WARRIOR].time).toBe(100000);
    });
  });

  describe('isBestRecord', () => {
    test('ベスト記録がない場合はtrueを返すこと', () => {
      const record = createRecord(120000, Rating.S, PlayerClass.WARRIOR);
      expect(isBestRecord(record, undefined)).toBe(true);
    });

    test('タイムが短い場合はtrueを返すこと', () => {
      const newRecord = createRecord(100000, Rating.S, PlayerClass.WARRIOR);
      const currentBest = createRecord(120000, Rating.S, PlayerClass.WARRIOR);

      expect(isBestRecord(newRecord, currentBest)).toBe(true);
    });

    test('タイムが長い場合はfalseを返すこと', () => {
      const newRecord = createRecord(150000, Rating.A, PlayerClass.WARRIOR);
      const currentBest = createRecord(120000, Rating.S, PlayerClass.WARRIOR);

      expect(isBestRecord(newRecord, currentBest)).toBe(false);
    });

    test('タイムが同じ場合はfalseを返すこと', () => {
      const newRecord = createRecord(120000, Rating.S, PlayerClass.WARRIOR);
      const currentBest = createRecord(120000, Rating.S, PlayerClass.WARRIOR);

      expect(isBestRecord(newRecord, currentBest)).toBe(false);
    });
  });

  describe('updateBestRecord', () => {
    test('ベスト記録がない場合は更新すること', () => {
      const record = createRecord(120000, Rating.S, PlayerClass.WARRIOR);
      const { records, isNewBest } = updateBestRecord(record, {});

      expect(isNewBest).toBe(true);
      expect(records[PlayerClass.WARRIOR]?.time).toBe(120000);
    });

    test('ベスト記録より速い場合は更新すること', () => {
      const existingRecords = {
        [PlayerClass.WARRIOR]: createRecord(150000, Rating.A, PlayerClass.WARRIOR),
      };
      const newRecord = createRecord(100000, Rating.S, PlayerClass.WARRIOR);

      const { records, isNewBest } = updateBestRecord(newRecord, existingRecords);

      expect(isNewBest).toBe(true);
      expect(records[PlayerClass.WARRIOR]?.time).toBe(100000);
    });

    test('ベスト記録より遅い場合は更新しないこと', () => {
      const existingRecords = {
        [PlayerClass.WARRIOR]: createRecord(100000, Rating.S, PlayerClass.WARRIOR),
      };
      const newRecord = createRecord(150000, Rating.A, PlayerClass.WARRIOR);

      const { records, isNewBest } = updateBestRecord(newRecord, existingRecords);

      expect(isNewBest).toBe(false);
      expect(records[PlayerClass.WARRIOR]?.time).toBe(100000);
    });

    test('別の職業の記録に影響しないこと', () => {
      const existingRecords = {
        [PlayerClass.WARRIOR]: createRecord(100000, Rating.S, PlayerClass.WARRIOR),
      };
      const newRecord = createRecord(150000, Rating.A, PlayerClass.THIEF);

      const { records } = updateBestRecord(newRecord, existingRecords);

      expect(records[PlayerClass.WARRIOR]?.time).toBe(100000);
      expect(records[PlayerClass.THIEF]?.time).toBe(150000);
    });
  });

  describe('saveRecord', () => {
    test('記録を保存してベスト記録を更新すること', () => {
      const record = createRecord(120000, Rating.S, PlayerClass.WARRIOR);
      const { isNewBest } = saveRecord(record);

      expect(isNewBest).toBe(true);

      const stored = loadBestRecords();
      expect(stored[PlayerClass.WARRIOR]?.time).toBe(120000);
    });
  });

  describe('古い形式の記録', () => {
    const legacy = { time: 100000, rating: Rating.S, playerClass: PlayerClass.WARRIOR, date: '2024-01-01T00:00:00.000Z' };
    const store = (value: unknown) => localStorage.setItem(STORAGE_KEYS.BEST_RECORDS, JSON.stringify(value));

    test('突破ステージ数の無い旧版の記録も読めること', () => {
      store({ warrior: legacy });
      expect(loadClassBests()).toEqual({
        warrior: { fastest: legacy, deepest: undefined },
        thief: { fastest: undefined, deepest: undefined },
      });
    });

    test('5ステージのクリアは、旧版より遅くても記録になり、旧版の記録も残ること', () => {
      store({ warrior: legacy });
      const clear = { ...createRecord(900000, Rating.A, PlayerClass.WARRIOR), stagesCleared: 5 };
      expect(saveRecord(clear).isNewBest).toBe(true);
      saveRecord({ ...clear, time: 800000 });
      expect(loadBestRecords().warrior).toMatchObject({ time: 800000, stagesCleared: 5, legacy });
    });

    test('最深到達を保存する前のクリアからは、全ステージ突破を補うこと', () => {
      store({ thief: { ...legacy, stagesCleared: 5 } });
      saveDeepestRecord(PlayerClass.THIEF, { stage: 2, level: 5, killCount: 8, cleared: false });
      expect(loadClassBests().thief.deepest).toEqual({ stage: 5, cleared: true });
    });

    test.each([null, [], 'x', 3, { warrior: null, thief: 5 }, { warrior: { time: 'x' } }, { warrior: { time: 1, rating: 'z' } }])(
      '壊れた記録 %j を読んでも落ちず、無いものとして扱うこと',
      value => {
        store(value);
        localStorage.setItem(STORAGE_KEYS.DEEPEST_RECORDS, JSON.stringify(value));
        expect(loadBestRecords()).toEqual({});
        expect(loadClassBests().warrior).toEqual({ fastest: undefined, deepest: undefined });
      }
    );
  });

  describe('saveDeepestRecord', () => {
    test('より深く進んだときだけ、職業ごとに更新すること', () => {
      saveDeepestRecord(PlayerClass.WARRIOR, { stage: 3, level: 12, killCount: 40, cleared: false });
      saveDeepestRecord(PlayerClass.WARRIOR, { stage: 1, level: 1, killCount: 0, cleared: false });
      saveDeepestRecord(PlayerClass.THIEF, { stage: 2, level: 9, killCount: 20, cleared: false });
      expect(loadClassBests().warrior.deepest).toMatchObject({ stage: 3, cleared: false });
      expect(loadClassBests().thief.deepest).toMatchObject({ stage: 2, cleared: false });
    });
  });

  describe('storage provider injection', () => {
    test('注入したStorageProviderから記録を読み込むこと', () => {
      const memoryStore = new Map<string, string>();
      const provider: StorageProvider = {
        getItem: (key: string) => memoryStore.get(key) ?? null,
        setItem: (key: string, value: string) => {
          memoryStore.set(key, value);
        },
        removeItem: (key: string) => {
          memoryStore.delete(key);
        },
      };
      const testRecord = {
        [PlayerClass.WARRIOR]: {
          time: 100000,
          rating: Rating.S,
          playerClass: PlayerClass.WARRIOR,
          date: '2024-01-01T00:00:00.000Z',
        },
      };
      provider.setItem(STORAGE_KEYS.BEST_RECORDS, JSON.stringify(testRecord));
      setRecordStorageProvider(provider);

      const records = loadBestRecords();
      expect(records[PlayerClass.WARRIOR]?.time).toBe(100000);
    });
  });
});

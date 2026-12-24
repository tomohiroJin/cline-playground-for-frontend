/**
 * デイリークイズの保存のテスト
 */
import {
  saveDailyResult,
  getDailyResult,
  getDailyStreak,
} from './daily-quiz-service';
import type { DailyResult } from './daily-quiz-service';

// localStorage モック
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

describe('daily-quiz-service', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  describe('saveDailyResult / getDailyResult', () => {
    it('結果を保存して取得できる', () => {
      const result: DailyResult = {
        dateKey: '2026-03-07',
        correctCount: 4,
        totalCount: 5,
        timestamp: Date.now(),
      };
      saveDailyResult(result);
      const loaded = getDailyResult('2026-03-07');
      expect(loaded).toEqual(result);
    });

    it('存在しない日付はundefinedを返す', () => {
      expect(getDailyResult('2026-01-01')).toBeUndefined();
    });
  });

  describe('getDailyStreak', () => {
    it('連続参加日数を正しく計算する', () => {
      // 3日連続の結果を保存
      const base: Omit<DailyResult, 'dateKey'> = { correctCount: 3, totalCount: 5, timestamp: 0 };
      saveDailyResult({ ...base, dateKey: '2026-03-05' });
      saveDailyResult({ ...base, dateKey: '2026-03-06' });
      saveDailyResult({ ...base, dateKey: '2026-03-07' });

      expect(getDailyStreak(new Date('2026-03-07'))).toBe(3);
    });

    it('途切れた場合は途切れた以降の日数を返す', () => {
      const base: Omit<DailyResult, 'dateKey'> = { correctCount: 3, totalCount: 5, timestamp: 0 };
      saveDailyResult({ ...base, dateKey: '2026-03-04' });
      // 03-05 は欠落
      saveDailyResult({ ...base, dateKey: '2026-03-06' });
      saveDailyResult({ ...base, dateKey: '2026-03-07' });

      expect(getDailyStreak(new Date('2026-03-07'))).toBe(2);
    });

    it('当日の結果がない場合は0を返す', () => {
      expect(getDailyStreak(new Date('2026-03-07'))).toBe(0);
    });
  });
});

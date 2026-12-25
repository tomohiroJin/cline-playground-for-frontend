import { StreakRecord } from '../../domain/difficulty-adjust';
import { getStreakRecord, saveStreakRecord } from './streak-record-storage';

// localStorage モック
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string): string | null => store[key] ?? null),
    setItem: jest.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: jest.fn((key: string) => { delete store[key]; }),
    clear: jest.fn(() => { store = {}; }),
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

beforeEach(() => {
  localStorageMock.clear();
  jest.clearAllMocks();
});

describe('getStreakRecord / saveStreakRecord', () => {
  it('初期状態では連勝・連敗ともに 0', () => {
    const record = getStreakRecord();
    expect(record.winStreak).toBe(0);
    expect(record.loseStreak).toBe(0);
  });

  it('保存した記録を読み込める', () => {
    const record: StreakRecord = { winStreak: 3, loseStreak: 0 };
    saveStreakRecord(record);
    const loaded = getStreakRecord();
    expect(loaded.winStreak).toBe(3);
    expect(loaded.loseStreak).toBe(0);
  });
});

describe('壊れたデータ', () => {
  it('JSON として読めなければ初期値を返す', () => {
    localStorage.setItem('ah_streak_record', '{broken');
    expect(getStreakRecord()).toEqual({ winStreak: 0, loseStreak: 0 });
  });
});

it.each(['null', '{}', '{"winStreak":"1","loseStreak":0}'])('形の違うデータ（%s）なら初期値を返す', (raw) => {
  localStorage.setItem('ah_streak_record', raw);
  expect(getStreakRecord()).toEqual({ winStreak: 0, loseStreak: 0 });
});

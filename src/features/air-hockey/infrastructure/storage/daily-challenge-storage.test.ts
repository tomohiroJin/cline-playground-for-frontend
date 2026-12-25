import { DailyChallengeResult } from '../../domain/daily-challenge';
import { getClearedDailyDates, getDailyChallengeResult, saveDailyChallengeResult } from './daily-challenge-storage';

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

describe('getDailyChallengeResult / saveDailyChallengeResult', () => {
  it('未プレイのチャレンジは undefined を返す', () => {
    const result = getDailyChallengeResult('2026-03-07');
    expect(result).toBeUndefined();
  });

  it('クリア結果を保存・読み込みできる', () => {
    const result: DailyChallengeResult = {
      date: '2026-03-07',
      isCleared: true,
      playerScore: 5,
      cpuScore: 2,
    };
    saveDailyChallengeResult(result);
    const loaded = getDailyChallengeResult('2026-03-07');
    expect(loaded).toBeDefined();
    expect(loaded!.isCleared).toBe(true);
    expect(loaded!.playerScore).toBe(5);
  });

  it('クリアした日に再戦で負けても、クリアの記録は消えない', () => {
    const cleared = { date: '2026-03-07', isCleared: true, playerScore: 3, cpuScore: 1 };
    saveDailyChallengeResult(cleared);
    saveDailyChallengeResult({ date: '2026-03-07', isCleared: false, playerScore: 0, cpuScore: 3 });
    expect(getDailyChallengeResult('2026-03-07')).toEqual(cleared);
  });

  it('異なる日付の結果は独立している', () => {
    saveDailyChallengeResult({
      date: '2026-03-07',
      isCleared: true,
      playerScore: 5,
      cpuScore: 2,
    });
    const other = getDailyChallengeResult('2026-03-08');
    expect(other).toBeUndefined();
  });
});

describe('壊れたデータ', () => {
  it('JSON として読めなければundefined を返す', () => {
    localStorage.setItem('ah_daily_challenge', '{broken');
    expect(getDailyChallengeResult('2026-03-07')).toBeUndefined();
  });
});

it.each(['null', '[]', '3', '{"2026-03-07":5}'])('形の違うデータ（%s）は無いものとして扱い、上書きできる', (raw) => {
  localStorage.setItem('ah_daily_challenge', raw);
  expect(getDailyChallengeResult('2026-03-07')).toBeUndefined();
  const result = { date: '2026-03-07', isCleared: true, playerScore: 3, cpuScore: 0 };
  saveDailyChallengeResult(result);
  expect(getDailyChallengeResult('2026-03-07')).toEqual(result);
});

describe('getClearedDailyDates', () => {
  it('クリアした日だけを返す（負けた日と、形の違うデータは除く）', () => {
    localStorage.setItem('ah_daily_challenge', '{"2026-03-01":5}');
    saveDailyChallengeResult({ date: '2026-03-06', isCleared: true, playerScore: 3, cpuScore: 1 });
    saveDailyChallengeResult({ date: '2026-03-07', isCleared: false, playerScore: 0, cpuScore: 3 });
    expect(getClearedDailyDates()).toEqual(['2026-03-06']);
  });
});

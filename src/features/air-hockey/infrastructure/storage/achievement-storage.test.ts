import { getUnlockedAchievements, saveUnlockedAchievements, clearAchievements } from './achievement-storage';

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

describe('実績の保存・読み込み', () => {
  it('解除済み実績を localStorage に保存できる', () => {
    saveUnlockedAchievements(['first_win', 'perfect']);
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'air_hockey_achievements',
      JSON.stringify(['first_win', 'perfect'])
    );
  });

  it('解除済み実績を localStorage から読み込める', () => {
    localStorageMock.getItem.mockReturnValueOnce(JSON.stringify(['first_win']));
    const result = getUnlockedAchievements();
    expect(result).toEqual(['first_win']);
  });

  it('localStorage が空の場合は空配列を返す', () => {
    localStorageMock.getItem.mockReturnValueOnce(null as unknown as string);
    const result = getUnlockedAchievements();
    expect(result).toEqual([]);
  });

  it('実績をクリアできる', () => {
    clearAchievements();
    expect(localStorageMock.removeItem).toHaveBeenCalledWith('air_hockey_achievements');
  });
});

describe('壊れたデータ', () => {
  it('JSON として読めなければ初期値を返す', () => {
    localStorage.setItem('air_hockey_achievements', '{broken');
    expect(getUnlockedAchievements()).toEqual([]);
  });
});

it.each(['null', '{}', '[1]'])('形の違うデータ（%s）なら初期値を返す', (raw) => {
  localStorage.setItem('air_hockey_achievements', raw);
  expect(getUnlockedAchievements()).toEqual([]);
});

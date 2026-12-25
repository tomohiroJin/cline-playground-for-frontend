import { UnlockState } from '../../domain/unlock';
import { getUnlockState, saveUnlockState } from './unlock-storage';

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

describe('getUnlockState / saveUnlockState', () => {
  it('初期状態では初期フィールド・アイテムのみアンロック', () => {
    const state = getUnlockState();
    expect(state.unlockedFields).toContain('classic');
    expect(state.unlockedFields).toContain('wide');
    expect(state.unlockedItems).toContain('split');
    expect(state.unlockedItems).toContain('speed');
    expect(state.unlockedItems).toContain('invisible');
  });

  it('保存した状態を読み込める', () => {
    const state: UnlockState = {
      unlockedFields: ['classic', 'wide', 'pillars'],
      unlockedItems: ['split', 'speed', 'invisible', 'shield'],
      totalWins: 5,
    };
    saveUnlockState(state);
    const loaded = getUnlockState();
    expect(loaded.unlockedFields).toContain('pillars');
    expect(loaded.unlockedItems).toContain('shield');
    expect(loaded.totalWins).toBe(5);
  });
});

describe('壊れたデータ', () => {
  it('JSON として読めなければ初期値を返す', () => {
    localStorage.setItem('ah_unlock_state', '{broken');
    expect(getUnlockState()).toEqual({
      unlockedFields: ['classic', 'wide'],
      unlockedItems: ['split', 'speed', 'invisible'],
      totalWins: 0,
    });
  });
});

it.each(['null', '{}', '{"unlockedFields":"classic","unlockedItems":[],"totalWins":0}', '{"unlockedFields":[],"unlockedItems":[],"totalWins":"3"}'])(
  '形の違うデータ（%s）なら初期値を返す',
  (raw) => {
    localStorage.setItem('ah_unlock_state', raw);
    expect(getUnlockState().unlockedFields).toEqual(['classic', 'wide']);
    expect(getUnlockState().totalWins).toBe(0);
  }
);

describe('Normal以上の勝利数', () => {
  const base = { unlockedFields: ['classic', 'wide'], unlockedItems: ['split'], totalWins: 5 };

  it('保存した値を読み込める', () => {
    saveUnlockState({ ...base, normalWins: 2 });
    expect(getUnlockState()).toEqual({ ...base, normalWins: 2 });
  });

  it('値が無い古いデータも、そのまま読み込める', () => {
    localStorage.setItem('ah_unlock_state', JSON.stringify(base));
    expect(getUnlockState()).toEqual(base);
  });

  it('値だけが壊れていたら、解放済みのものを残してその値だけ捨てる', () => {
    localStorage.setItem('ah_unlock_state', JSON.stringify({ ...base, normalWins: '2' }));
    expect(getUnlockState()).toEqual(base);
  });
});

import { renderHook, act } from '@testing-library/react';
import { useStore } from './use-store';
import { SAVE_KEY } from '../../infrastructure/storage-constants';

describe('useStore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('デフォルト値で初期化される', () => {
    const { result } = renderHook(() => useStore());
    expect(result.current.data.pts).toBe(0);
    expect(result.current.data.plays).toBe(0);
    expect(result.current.data.best).toBe(0);
    expect(result.current.data.sty).toEqual(['standard']);
    expect(result.current.data.eq).toEqual(['standard']);
  });

  it('localStorageから読み込む', () => {
    const saved = {
      pts: 100,
      plays: 5,
      best: 500,
      bestSt: 3,
      sty: ['standard', 'aggressive'],
      ui: ['slot2'],
      eq: ['aggressive'],
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    const { result } = renderHook(() => useStore());
    expect(result.current.data.pts).toBe(100);
    expect(result.current.data.sty).toContain('aggressive');
  });

  it('addPtsでPTが追加される', () => {
    const { result } = renderHook(() => useStore());
    act(() => result.current.addPts(50));
    expect(result.current.data.pts).toBe(50);
  });

  it('spendでPTが消費される', () => {
    const { result } = renderHook(() => useStore());
    act(() => result.current.addPts(100));
    let success: boolean;
    act(() => { success = result.current.spend(30); });
    expect(success!).toBe(true);
    expect(result.current.data.pts).toBe(70);
  });

  it('spend失敗で残高不足', () => {
    const { result } = renderHook(() => useStore());
    let success: boolean;
    act(() => { success = result.current.spend(100); });
    expect(success!).toBe(false);
    expect(result.current.data.pts).toBe(0);
  });

  it('hasStyleで所持判定', () => {
    const { result } = renderHook(() => useStore());
    expect(result.current.hasStyle('standard')).toBe(true);
    expect(result.current.hasStyle('aggressive')).toBe(false);
  });

  it('ownStyleでスタイル追加', () => {
    const { result } = renderHook(() => useStore());
    act(() => result.current.ownStyle('aggressive'));
    expect(result.current.data.sty).toContain('aggressive');
  });

  it('toggleEqで装備をトグル', () => {
    const { result } = renderHook(() => useStore());
    // standard は最初から装備されている
    expect(result.current.isEq('standard')).toBe(true);

    // 未所持スタイルは装備できない
    let ok: boolean;
    act(() => { ok = result.current.toggleEq('aggressive'); });
    expect(ok!).toBe(false);

    // スタイルを購入して装備
    act(() => result.current.ownStyle('aggressive'));
    act(() => { ok = result.current.toggleEq('aggressive'); });
    expect(ok!).toBe(true);
    expect(result.current.isEq('aggressive')).toBe(true);
  });

  it('maxSlotsでスロット数を取得', () => {
    const { result } = renderHook(() => useStore());
    expect(result.current.maxSlots()).toBe(1);
    act(() => result.current.ownUnlock('slot2'));
    expect(result.current.maxSlots()).toBe(2);
  });

  it('updateBestでベスト更新', () => {
    const { result } = renderHook(() => useStore());
    act(() => result.current.updateBest(500, 3));
    expect(result.current.data.best).toBe(500);
    expect(result.current.data.bestSt).toBe(3);
    expect(result.current.data.plays).toBe(1);
  });

  describe('保存データの形と読み込み', () => {
    const FRESH = {
      pts: 0,
      plays: 0,
      best: 0,
      bestSt: 0,
      sty: ['standard'],
      ui: [],
      eq: ['standard'],
    };

    const loadWith = (key: string, raw: string) => {
      localStorage.setItem(key, raw);
      return renderHook(() => useStore()).result.current.data;
    };

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('開いただけでは保存しない', () => {
      renderHook(() => useStore());
      expect(localStorage).toHaveLength(0);
    });

    it('変更するたびに、全項目を JSON で rlcd12 に保存する', () => {
      const { result } = renderHook(() => useStore());
      act(() => result.current.addPts(50));
      expect(localStorage.getItem('rlcd12')).toBe(JSON.stringify({ ...FRESH, pts: 50 }));
      expect(localStorage).toHaveLength(1);
    });

    it('欠けた項目は初期値で補い、知らない項目は残す', () => {
      expect(loadWith('rlcd12', '{"pts":10,"extra":1}')).toEqual({ ...FRESH, pts: 10, extra: 1 });
    });

    it.each([
      ['文字列', '{"eq":"aggressive"}', ['aggressive']],
      ['空の配列', '{"eq":[]}', ['standard']],
      ['配列でも文字列でもない値', '{"eq":1}', ['standard']],
    ])('装備が%sなら配列に直す', (_label, raw, eq) => {
      expect(loadWith('rlcd12', raw).eq).toEqual(eq);
    });

    it('プレイ済みならチュートリアルを完了扱いにする。保存は書き換えない', () => {
      expect(loadWith('rlcd12', '{"plays":1}').tutorialDone).toBe(true);
      expect(localStorage.getItem('rlcd12')).toBe('{"plays":1}');
    });

    it('未プレイならチュートリアルを完了扱いにしない', () => {
      expect(loadWith('rlcd12', '{"plays":0}').tutorialDone).toBeUndefined();
    });

    it.each(['rlcd10', 'rlcd11'])('旧キー %s のデータを今のキーへ移す', (key) => {
      expect(loadWith(key, '{"pts":7}').pts).toBe(7);
      expect(localStorage.getItem('rlcd12')).toBe('{"pts":7}');
      expect(localStorage.getItem(key)).toBeNull();
    });

    it('旧キーが2つあれば rlcd10 を移し、rlcd11 は残す', () => {
      localStorage.setItem('rlcd11', '{"pts":11}');
      expect(loadWith('rlcd10', '{"pts":10}').pts).toBe(10);
      expect(localStorage.getItem('rlcd11')).toBe('{"pts":11}');
    });

    it('今のキーにデータがあれば、旧キーは読まずに残す', () => {
      localStorage.setItem('rlcd10', '{"pts":10}');
      expect(loadWith('rlcd12', '{"pts":12}').pts).toBe(12);
      expect(localStorage.getItem('rlcd10')).toBe('{"pts":10}');
    });

    it('壊れたデータなら初期値で始め、壊れたデータは残す', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      expect(loadWith('rlcd12', '{broken')).toEqual(FRESH);
      expect(consoleSpy).toHaveBeenCalledWith('[Store] load:', expect.any(SyntaxError));
      expect(localStorage.getItem('rlcd12')).toBe('{broken');
    });

    it('読み込めない環境では初期値で始める', () => {
      const error = new Error('blocked');
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw error;
      });
      expect(renderHook(() => useStore()).result.current.data).toEqual(FRESH);
      expect(consoleSpy).toHaveBeenCalledWith('[Store] load:', error);
    });

    it('保存できない環境でも、画面の値は更新する', () => {
      const error = new Error('quota exceeded');
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw error;
      });
      const { result } = renderHook(() => useStore());
      act(() => result.current.addPts(50));
      expect(result.current.data.pts).toBe(50);
      expect(consoleSpy).toHaveBeenCalledWith('[Store] save:', error);
    });
  });
});

import { isStageUnlocked, type StoryProgress } from '../../domain/story';
import { loadStoryProgress, saveStoryProgress, resetStoryProgress, STORY_PROGRESS_KEY } from './story-progress-storage';
import { CHAPTER_1_STAGES } from '../../domain/dialogue-data';

// localStorage のモック
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] ?? null),
    setItem: jest.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: jest.fn((key: string) => { delete store[key]; }),
    clear: jest.fn(() => { store = {}; }),
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

beforeEach(() => {
  localStorageMock.clear();
  jest.clearAllMocks();
});

describe('ストーリー進行の保存と読み込み', () => {

  describe('loadStoryProgress', () => {
    it('初期状態で空のクリア済みステージ配列を返す', () => {
      const progress = loadStoryProgress();
      expect(progress.clearedStages).toEqual([]);
    });

    it('保存済みデータを正しく読み込む', () => {
      const saved: StoryProgress = { clearedStages: ['1-1', '1-2'] };
      localStorageMock.setItem(STORY_PROGRESS_KEY, JSON.stringify(saved));

      const progress = loadStoryProgress();
      expect(progress.clearedStages).toEqual(['1-1', '1-2']);
    });

    it('不正な JSON の場合はフォールバックを返す', () => {
      localStorageMock.setItem(STORY_PROGRESS_KEY, '{invalid json');

      const progress = loadStoryProgress();
      expect(progress).toEqual({ clearedStages: [] });
    });

    it('clearedStages が配列でない場合はフォールバックを返す', () => {
      localStorageMock.setItem(STORY_PROGRESS_KEY, JSON.stringify({ clearedStages: 'not-array' }));

      const progress = loadStoryProgress();
      expect(progress).toEqual({ clearedStages: [] });
    });

    it('パースしたデータに clearedStages がない場合はフォールバックを返す', () => {
      localStorageMock.setItem(STORY_PROGRESS_KEY, JSON.stringify({ other: 'data' }));

      const progress = loadStoryProgress();
      expect(progress).toEqual({ clearedStages: [] });
    });
  });

  describe('saveStoryProgress', () => {
    it('進行データを localStorage に保存する', () => {
      const progress: StoryProgress = { clearedStages: ['1-1'] };
      saveStoryProgress(progress);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        STORY_PROGRESS_KEY,
        JSON.stringify(progress)
      );
    });
  });

  describe('save → load の往復テスト', () => {
    it('保存したデータを正しく読み込める', () => {
      const original: StoryProgress = { clearedStages: ['1-1', '1-2'] };
      saveStoryProgress(original);

      const loaded = loadStoryProgress();
      expect(loaded).toEqual(original);
    });
  });

  describe('resetStoryProgress', () => {
    it('進行データを削除する', () => {
      saveStoryProgress({ clearedStages: ['1-1'] });
      resetStoryProgress();

      expect(localStorageMock.removeItem).toHaveBeenCalledWith(STORY_PROGRESS_KEY);
    });

    it('リセット後は初期状態に戻る', () => {
      saveStoryProgress({ clearedStages: ['1-1', '1-2'] });
      resetStoryProgress();

      const progress = loadStoryProgress();
      expect(progress.clearedStages).toEqual([]);
    });
  });

  describe('localStorage キー', () => {
    it('ストーリー進行キーが ah_story_progress である', () => {
      expect(STORY_PROGRESS_KEY).toBe('ah_story_progress');
    });
  });
});

describe('ストーリーモード完全フロー', () => {
  it('初期状態から全ステージクリアまでの進行', () => {
    // 1. 初期状態確認
    let progress = loadStoryProgress();
    expect(progress.clearedStages).toEqual([]);
    expect(isStageUnlocked('1-1', progress, CHAPTER_1_STAGES)).toBe(true);
    expect(isStageUnlocked('1-2', progress, CHAPTER_1_STAGES)).toBe(false);

    // 2. ステージ 1-1 クリア
    progress = { clearedStages: [...progress.clearedStages, '1-1'] };
    saveStoryProgress(progress);
    progress = loadStoryProgress();
    expect(isStageUnlocked('1-2', progress, CHAPTER_1_STAGES)).toBe(true);
    expect(isStageUnlocked('1-3', progress, CHAPTER_1_STAGES)).toBe(false);

    // 3. ステージ 1-2 クリア
    progress = { clearedStages: [...progress.clearedStages, '1-2'] };
    saveStoryProgress(progress);
    progress = loadStoryProgress();
    expect(isStageUnlocked('1-3', progress, CHAPTER_1_STAGES)).toBe(true);

    // 4. ステージ 1-3 クリア（全クリア）
    progress = { clearedStages: [...progress.clearedStages, '1-3'] };
    saveStoryProgress(progress);
    progress = loadStoryProgress();
    expect(progress.clearedStages).toHaveLength(3);
  });

  it('敗北時はステージが進行しない', () => {
    const progress = loadStoryProgress();
    // 1-1 で敗北 → 進行データに変更なし
    saveStoryProgress(progress);
    const afterLoss = loadStoryProgress();
    expect(afterLoss.clearedStages).toEqual([]);
    expect(isStageUnlocked('1-2', afterLoss, CHAPTER_1_STAGES)).toBe(false);
  });

  it('リセット後に初期状態に戻る', () => {
    saveStoryProgress({ clearedStages: ['1-1', '1-2', '1-3'] });
    resetStoryProgress();
    const progress = loadStoryProgress();
    expect(progress.clearedStages).toEqual([]);
  });
});

describe('進行の保存とステージの解放', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('勝利時にクリアフラグを保存し、次ステージが解放される', () => {
    // 初期状態
    let progress = loadStoryProgress();
    expect(progress.clearedStages).toEqual([]);

    // ステージ1-1をクリア
    progress = { clearedStages: ['1-1'] };
    saveStoryProgress(progress);

    // 読み込みで反映される
    const loaded = loadStoryProgress();
    expect(loaded.clearedStages).toContain('1-1');
    expect(isStageUnlocked('1-2', loaded, CHAPTER_1_STAGES)).toBe(true);
  });

  it('全ステージクリアのフロー', () => {
    // 各ステージを順にクリア
    saveStoryProgress({ clearedStages: ['1-1'] });
    saveStoryProgress({ clearedStages: ['1-1', '1-2'] });
    saveStoryProgress({ clearedStages: ['1-1', '1-2', '1-3'] });

    const progress = loadStoryProgress();
    expect(progress.clearedStages).toHaveLength(3);

    // 全ステージ解放済み
    CHAPTER_1_STAGES.forEach(stage => {
      expect(isStageUnlocked(stage.id, progress, CHAPTER_1_STAGES)).toBe(true);
    });
  });

  it('リセットで全進行データがクリアされる', () => {
    saveStoryProgress({ clearedStages: ['1-1', '1-2'] });
    resetStoryProgress();

    const progress = loadStoryProgress();
    expect(progress.clearedStages).toEqual([]);
    expect(isStageUnlocked('1-2', progress, CHAPTER_1_STAGES)).toBe(false);
  });
});

describe('保存の容量が足りないとき', () => {
  it('例外をそのまま投げる', () => {
    localStorageMock.setItem.mockImplementationOnce(() => {
      throw new DOMException('容量超過', 'QuotaExceededError');
    });
    expect(() => saveStoryProgress({ clearedStages: ['1-1'] })).toThrow('容量超過');
  });
});

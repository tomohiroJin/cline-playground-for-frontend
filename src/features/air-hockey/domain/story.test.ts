/**
 * ステージの解放順のテスト（保存は infrastructure/storage/story-progress-storage.test.ts）
 */
import { isStageUnlocked } from './story';
import type { StoryProgress, StageDefinition } from './story';
import { CHAPTER_1_STAGES } from './dialogue-data';

// テスト用のステージデータ
const TEST_STAGES: StageDefinition[] = [
  {
    id: '1-1',
    chapter: 1,
    stageNumber: 1,
    name: 'テストステージ1',
    characterId: 'hiro',
    fieldId: 'classic',
    difficulty: 'easy',
    winScore: 3,
    preDialogue: [],
    postWinDialogue: [],
    postLoseDialogue: [],
  },
  {
    id: '1-2',
    chapter: 1,
    stageNumber: 2,
    name: 'テストステージ2',
    characterId: 'misaki',
    fieldId: 'wide',
    difficulty: 'normal',
    winScore: 3,
    preDialogue: [],
    postWinDialogue: [],
    postLoseDialogue: [],
  },
  {
    id: '1-3',
    chapter: 1,
    stageNumber: 3,
    name: 'テストステージ3',
    characterId: 'takuma',
    fieldId: 'pillars',
    difficulty: 'hard',
    winScore: 5,
    preDialogue: [],
    postWinDialogue: [],
    postLoseDialogue: [],
  },
];


describe('ステージの解放順', () => {
  // ── ステージ解放判定 ───────────────────────────────
  describe('isStageUnlocked', () => {
    it('最初のステージ（1-1）は常に解放されている', () => {
      const progress: StoryProgress = { clearedStages: [] };
      expect(isStageUnlocked('1-1', progress, TEST_STAGES)).toBe(true);
    });

    it('前のステージがクリア済みなら次のステージが解放される', () => {
      const progress: StoryProgress = { clearedStages: ['1-1'] };
      expect(isStageUnlocked('1-2', progress, TEST_STAGES)).toBe(true);
    });

    it('前のステージが未クリアなら次のステージは未解放', () => {
      const progress: StoryProgress = { clearedStages: [] };
      expect(isStageUnlocked('1-2', progress, TEST_STAGES)).toBe(false);
    });

    it('1-1 と 1-2 がクリア済みなら 1-3 が解放される', () => {
      const progress: StoryProgress = { clearedStages: ['1-1', '1-2'] };
      expect(isStageUnlocked('1-3', progress, TEST_STAGES)).toBe(true);
    });

    it('1-1 だけクリアでは 1-3 は未解放', () => {
      const progress: StoryProgress = { clearedStages: ['1-1'] };
      expect(isStageUnlocked('1-3', progress, TEST_STAGES)).toBe(false);
    });
  });
});

describe('ステージ選択の解放ロジック', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('初期状態: ステージ1-1のみ解放', () => {
    const progress: StoryProgress = { clearedStages: [] };
    expect(isStageUnlocked('1-1', progress, CHAPTER_1_STAGES)).toBe(true);
    expect(isStageUnlocked('1-2', progress, CHAPTER_1_STAGES)).toBe(false);
    expect(isStageUnlocked('1-3', progress, CHAPTER_1_STAGES)).toBe(false);
  });

  it('1-1クリア後: 1-2が解放される', () => {
    const progress: StoryProgress = { clearedStages: ['1-1'] };
    expect(isStageUnlocked('1-1', progress, CHAPTER_1_STAGES)).toBe(true);
    expect(isStageUnlocked('1-2', progress, CHAPTER_1_STAGES)).toBe(true);
    expect(isStageUnlocked('1-3', progress, CHAPTER_1_STAGES)).toBe(false);
  });

  it('1-1, 1-2クリア後: 1-3が解放される', () => {
    const progress: StoryProgress = { clearedStages: ['1-1', '1-2'] };
    expect(isStageUnlocked('1-3', progress, CHAPTER_1_STAGES)).toBe(true);
  });
});



/**
 * ダイアログデータの整合性テスト
 */
import { CHAPTER_1_STAGES } from './dialogue-data';
import { STORY_CHARACTERS } from './characters';
import { FIELDS } from './config';
import { PLAYER_CHARACTER, BACKGROUND_MAP, findCharacterById } from './characters';
import type { Difficulty } from './types';

describe('ダイアログデータ整合性', () => {
  it('第1章は3ステージある', () => {
    expect(CHAPTER_1_STAGES).toHaveLength(3);
  });

  it('ステージ ID が "1-1", "1-2", "1-3" である', () => {
    const ids = CHAPTER_1_STAGES.map(s => s.id);
    expect(ids).toEqual(['1-1', '1-2', '1-3']);
  });

  it.each(CHAPTER_1_STAGES)('ステージ $id の characterId がストーリーキャラに存在する', (stage) => {
    const validIds = [...Object.values(STORY_CHARACTERS).map(c => c.id), 'player'];
    // preDialogue の characterId も確認
    stage.preDialogue.forEach(d => {
      expect(validIds).toContain(d.characterId);
    });
    stage.postWinDialogue.forEach(d => {
      expect(validIds).toContain(d.characterId);
    });
    stage.postLoseDialogue.forEach(d => {
      expect(validIds).toContain(d.characterId);
    });
  });

  it.each(CHAPTER_1_STAGES)('ステージ $id の fieldId が FIELDS に存在する', (stage) => {
    const fieldIds = FIELDS.map(f => f.id);
    expect(fieldIds).toContain(stage.fieldId);
  });

  it.each(CHAPTER_1_STAGES)('ステージ $id にダイアログがある', (stage) => {
    expect(stage.preDialogue.length).toBeGreaterThan(0);
    expect(stage.postWinDialogue.length).toBeGreaterThan(0);
    expect(stage.postLoseDialogue.length).toBeGreaterThan(0);
  });

  it('難易度が easy → normal → hard の順になっている', () => {
    expect(CHAPTER_1_STAGES[0].difficulty).toBe('easy');
    expect(CHAPTER_1_STAGES[1].difficulty).toBe('normal');
    expect(CHAPTER_1_STAGES[2].difficulty).toBe('hard');
  });
});

describe('StageDefinition の拡張', () => {
  it('backgroundId フィールドが使える', () => {
    const stage = CHAPTER_1_STAGES[0];
    expect(stage.backgroundId).toBeDefined();
  });

  it('chapterTitle フィールドが使える', () => {
    const stage = CHAPTER_1_STAGES[0];
    expect(stage.chapterTitle).toBeDefined();
  });

  it('chapterSubtitle フィールドが使える', () => {
    const stage = CHAPTER_1_STAGES[0];
    expect(stage.chapterSubtitle).toBeDefined();
  });

  it('isChapterFinale フィールドが使える', () => {
    const stage = CHAPTER_1_STAGES[2];
    expect(stage.isChapterFinale).toBe(true);
  });
});

describe('ダイアログデータ更新', () => {
  describe('ステージ 1-1', () => {
    const stage = CHAPTER_1_STAGES[0];

    it('backgroundId が bg-clubroom である', () => {
      expect(stage.backgroundId).toBe('bg-clubroom');
    });

    it('chapterTitle が "第1章" である', () => {
      expect(stage.chapterTitle).toBe('第1章');
    });

    it('chapterSubtitle が "はじめの一打" である', () => {
      expect(stage.chapterSubtitle).toBe('はじめの一打');
    });
  });

  describe('ステージ 1-2', () => {
    const stage = CHAPTER_1_STAGES[1];

    it('backgroundId が bg-gym である', () => {
      expect(stage.backgroundId).toBe('bg-gym');
    });

    it('chapterTitle が未定義', () => {
      expect(stage.chapterTitle).toBeUndefined();
    });
  });

  describe('ステージ 1-3', () => {
    const stage = CHAPTER_1_STAGES[2];

    it('backgroundId が bg-school-gate である', () => {
      expect(stage.backgroundId).toBe('bg-school-gate');
    });

    it('isChapterFinale が true である', () => {
      expect(stage.isChapterFinale).toBe(true);
    });
  });

  describe('ダイアログの expression', () => {
    it('勝利・励まし系のダイアログに expression: happy がある', () => {
      // 1-1 の勝利後ダイアログに少なくとも1つ happy がある
      const stage1Win = CHAPTER_1_STAGES[0].postWinDialogue;
      const hasHappy = stage1Win.some(d => d.expression === 'happy');
      expect(hasHappy).toBe(true);
    });

    it('expression が設定されていないダイアログも存在する（通常会話）', () => {
      const stage1Pre = CHAPTER_1_STAGES[0].preDialogue;
      const hasNoExpression = stage1Pre.some(d => d.expression === undefined);
      expect(hasNoExpression).toBe(true);
    });
  });

  describe('backgroundId が BACKGROUND_MAP に存在する', () => {
    it.each(CHAPTER_1_STAGES)('ステージ $id の backgroundId が有効', (stage) => {
      if (stage.backgroundId) {
        expect(BACKGROUND_MAP[stage.backgroundId]).toBeDefined();
      }
    });
  });
});

describe('ステージ定義の整合性', () => {
  it('全ステージのキャラクターが定義されている', () => {
    for (const stage of CHAPTER_1_STAGES) {
      const char = findCharacterById(stage.characterId);
      expect(char).toBeDefined();
      expect(char?.name).toBeTruthy();
      expect(char?.icon).toBeTruthy();
      expect(char?.reactions.onScore.length).toBeGreaterThan(0);
      expect(char?.reactions.onConcede.length).toBeGreaterThan(0);
      expect(char?.reactions.onWin.length).toBeGreaterThan(0);
      expect(char?.reactions.onLose.length).toBeGreaterThan(0);
    }
  });

  it('全ステージのフィールドが定義されている', () => {
    for (const stage of CHAPTER_1_STAGES) {
      const field = FIELDS.find(f => f.id === stage.fieldId);
      expect(field).toBeDefined();
      expect(field?.goalSize).toBeGreaterThan(0);
    }
  });

  it('全ステージの難易度が有効', () => {
    const validDifficulties: Difficulty[] = ['easy', 'normal', 'hard'];
    for (const stage of CHAPTER_1_STAGES) {
      expect(validDifficulties).toContain(stage.difficulty);
    }
  });

  it('ステージ順が難易度昇順', () => {
    const difficultyOrder: Record<Difficulty, number> = { easy: 0, normal: 1, hard: 2 };
    for (let i = 1; i < CHAPTER_1_STAGES.length; i++) {
      const prev = difficultyOrder[CHAPTER_1_STAGES[i - 1].difficulty];
      const curr = difficultyOrder[CHAPTER_1_STAGES[i].difficulty];
      expect(curr).toBeGreaterThanOrEqual(prev);
    }
  });

  it('勝利スコアがステージの進行に応じて適切', () => {
    // 1-1, 1-2 は3点先取、1-3 は5点先取
    expect(CHAPTER_1_STAGES[0].winScore).toBe(3);
    expect(CHAPTER_1_STAGES[1].winScore).toBe(3);
    expect(CHAPTER_1_STAGES[2].winScore).toBe(5);
  });
});

describe('ダイアログデータの整合性', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  CHAPTER_1_STAGES.forEach(stage => {
    describe(`ステージ ${stage.id}: ${stage.name}`, () => {
      it('試合前ダイアログのキャラクターIDが有効', () => {
        stage.preDialogue.forEach(d => {
          const char = findCharacterById(d.characterId);
          expect(char).toBeDefined();
        });
      });

      it('勝利後ダイアログのキャラクターIDが有効', () => {
        stage.postWinDialogue.forEach(d => {
          const char = findCharacterById(d.characterId);
          expect(char).toBeDefined();
        });
      });

      it('敗北後ダイアログのキャラクターIDが有効', () => {
        stage.postLoseDialogue.forEach(d => {
          const char = findCharacterById(d.characterId);
          expect(char).toBeDefined();
        });
      });
    });
  });

  describe('VS画面に必要なデータの整合性', () => {
    it('プレイヤーキャラクターが定義されている', () => {
      expect(PLAYER_CHARACTER.id).toBe('player');
      expect(PLAYER_CHARACTER.name).toBe('アキラ');
      expect(PLAYER_CHARACTER.icon).toBeTruthy();
    });

    CHAPTER_1_STAGES.forEach(stage => {
      it(`ステージ ${stage.id} の対戦相手キャラクターが定義されている`, () => {
        const char = findCharacterById(stage.characterId);
        expect(char).toBeDefined();
        expect(char?.name).toBeTruthy();
        expect(char?.icon).toBeTruthy();
      });

      it(`ステージ ${stage.id} のフィールドが定義されている`, () => {
        const field = FIELDS.find(f => f.id === stage.fieldId);
        expect(field).toBeDefined();
        expect(field?.name).toBeTruthy();
      });
    });
  });

  describe('リザルト画面のストーリーモード対応', () => {
    it('次のステージの存在判定が正しく動作する', () => {
      // ステージ1-1の次は1-2
      const stage1Idx = CHAPTER_1_STAGES.findIndex(s => s.id === '1-1');
      expect(CHAPTER_1_STAGES[stage1Idx + 1]).toBeDefined();
      expect(CHAPTER_1_STAGES[stage1Idx + 1].id).toBe('1-2');

      // ステージ1-3の次はない（最終ステージ）
      const stage3Idx = CHAPTER_1_STAGES.findIndex(s => s.id === '1-3');
      expect(CHAPTER_1_STAGES[stage3Idx + 1]).toBeUndefined();
    });
  });
});

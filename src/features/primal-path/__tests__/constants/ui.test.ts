/**
 * constants/ui.ts のテスト
 */
import { CIV_TYPES, CIV_KEYS, TC, TN } from '../../domain/constants/civilization';
import { CAT_CL, LOG_COLORS, TB_SUMMARY, TB_KEY_COLOR } from '../../presentation/ui-constants';
import { TB_DEFAULTS } from '../../domain/constants/tree';
import type { TreeBonus } from '../../domain/types/common';

describe('constants/ui', () => {
  describe('CIV_TYPES', () => {
    it('3つの文明タイプが定義されている', () => {
      expect(CIV_TYPES).toEqual(['tech', 'life', 'rit']);
    });
  });

  describe('CIV_KEYS', () => {
    it('文明タイプとキーのマッピングが定義されている', () => {
      expect(CIV_KEYS.tech).toBe('cT');
      expect(CIV_KEYS.life).toBe('cL');
      expect(CIV_KEYS.rit).toBe('cR');
    });
  });

  describe('TC / TN（文明カラー / 文明名）', () => {
    it('4つの文明タイプ拡張のカラーと名前が定義されている', () => {
      expect(Object.keys(TC)).toHaveLength(4);
      expect(Object.keys(TN)).toHaveLength(4);
    });
  });

  describe('CAT_CL（カテゴリカラー）', () => {
    it('カテゴリカラーが定義されている', () => {
      expect(CAT_CL).toHaveProperty('atk');
      expect(CAT_CL).toHaveProperty('hp');
    });
  });

  describe('LOG_COLORS', () => {
    it('ログカラーが定義されている', () => {
      expect(LOG_COLORS).toHaveProperty('gc');
      expect(LOG_COLORS).toHaveProperty('xc');
    });
  });

  describe('TB_SUMMARY / TB_DEFAULTS', () => {
    it('TB_SUMMARYが定義されている', () => {
      expect(TB_SUMMARY.length).toBeGreaterThanOrEqual(1);
    });

    it('TB_DEFAULTSが定義されている', () => {
      expect(TB_DEFAULTS).toHaveProperty('bA');
      expect(TB_DEFAULTS.bA).toBe(0);
    });
  });

  describe('TB_SUMMARY の書式', () => {
    // 戦闘画面のプレイヤー欄と同じ組み立て方
    const summarize = (tb: TreeBonus): string[] =>
      TB_SUMMARY.filter(s => tb[s.k] !== 0).map(s => s.f(tb[s.k]));

    it('デフォルトボーナスの場合空配列を返す', () => {
      expect(summarize({ ...TB_DEFAULTS })).toEqual([]);
    });

    it('ATKボーナスがある場合ATK+Nを含む', () => {
      const tb = { ...TB_DEFAULTS, bA: 5 };
      expect(summarize(tb)).toContain('ATK+5');
    });

    it('HPボーナスがある場合HP+Nを含む', () => {
      const tb = { ...TB_DEFAULTS, bH: 20 };
      expect(summarize(tb)).toContain('HP+20');
    });

    it('DEFボーナスがある場合DEF+Nを含む', () => {
      const tb = { ...TB_DEFAULTS, bD: 3 };
      expect(summarize(tb)).toContain('DEF+3');
    });

    it('会心ボーナスがある場合パーセント表示で含む', () => {
      const tb = { ...TB_DEFAULTS, cr: 0.1 };
      expect(summarize(tb)).toContain('会心+10%');
    });

    it('骨ボーナスがある場合パーセント表示で含む', () => {
      const tb = { ...TB_DEFAULTS, bM: 0.25 };
      expect(summarize(tb)).toContain('骨+25%');
    });

    it('復活ボーナスがある場合に表示される', () => {
      const tb = { ...TB_DEFAULTS, rv: 1 };
      expect(summarize(tb)).toContain('復活');
    });

    it('仲間枠ボーナスがある場合に表示される', () => {
      const tb = { ...TB_DEFAULTS, aS: 1 };
      expect(summarize(tb)).toContain('仲間枠+1');
    });

    it('複数ボーナスがある場合に全て表示される', () => {
      const tb = { ...TB_DEFAULTS, bA: 5, bH: 10, cr: 0.05 };
      const parts = summarize(tb);
      expect(parts).toContain('ATK+5');
      expect(parts).toContain('HP+10');
      expect(parts).toContain('会心+5%');
    });
  });

  describe('TB_KEY_COLOR', () => {
    it('ツリーボーナスキーカラーが定義されている', () => {
      expect(TB_KEY_COLOR).toBeDefined();
    });
  });
});

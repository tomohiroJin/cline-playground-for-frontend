/**
 * domain/progression/tree-service のテスト
 */
import { getTB, bestDiffLabel } from '../../../domain/progression/tree-service';
import { TB_DEFAULTS, TREE } from '../../../domain/constants/tree';
import { FRESH_SAVE } from '../../../domain/constants/save';
import { DIFFS } from '../../../domain/constants/difficulty';

describe('domain/progression/tree-service', () => {
  describe('getTB', () => {
    it('空のツリーの場合デフォルト値を返す', () => {
      const tb = getTB({});
      expect(tb).toEqual(TB_DEFAULTS);
    });

    it('購入済みノードのボーナスが反映される', () => {
      // Arrange: 最初のツリーノードを購入
      const firstNode = TREE[0];
      if (!firstNode) return;
      const tree: Record<string, number> = { [firstNode.id]: 1 };

      // Act
      const tb = getTB(tree);

      // Assert: ノードの効果が適用されている
      const effectKeys = Object.keys(firstNode.e) as (keyof typeof firstNode.e)[];
      effectKeys.forEach(k => {
        const v = firstNode.e[k];
        if (v !== undefined) {
          expect(tb[k]).toBe(TB_DEFAULTS[k] + v);
        }
      });
    });

    it('複数ノード購入時にボーナスが累積する', () => {
      // Arrange: 同じ効果を持つ2つのノードを探す
      const bANodes = TREE.filter(n => n.e.bA !== undefined);
      if (bANodes.length < 2) return;
      const tree: Record<string, number> = {
        [bANodes[0].id]: 1,
        [bANodes[1].id]: 1,
      };

      // Act
      const tb = getTB(tree);

      // Assert: bA が2つ分累積
      expect(tb.bA).toBe(TB_DEFAULTS.bA + (bANodes[0].e.bA ?? 0) + (bANodes[1].e.bA ?? 0));
    });

    it('tree[id]=0のノードは無視される', () => {
      // Arrange
      const firstNode = TREE[0];
      if (!firstNode) return;
      const tree: Record<string, number> = { [firstNode.id]: 0 };

      // Act
      const tb = getTB(tree);

      // Assert: デフォルト値と同じ
      expect(tb).toEqual(TB_DEFAULTS);
    });

    it('存在しないノードIDは無視される', () => {
      // Arrange
      const tree: Record<string, number> = { 'nonexistent_node': 1 };

      // Act
      const tb = getTB(tree);

      // Assert: デフォルト値と同じ
      expect(tb).toEqual(TB_DEFAULTS);
    });
  });

  describe('bestDiffLabel', () => {
    it('クリアした難易度がない場合は空文字を返す', () => {
      expect(bestDiffLabel({ ...FRESH_SAVE })).toBe('');
    });

    it('クリア済み難易度がある場合にアイコン+名前を返す', () => {
      // Arrange
      const save = { ...FRESH_SAVE, best: { 0: 1 } };

      // Act
      const label = bestDiffLabel(save);

      // Assert
      expect(label).toContain(DIFFS[0].ic);
      expect(label).toContain(DIFFS[0].n);
    });

    it('複数難易度クリア済みの場合にスペース区切りで結合される', () => {
      // Arrange
      const save = { ...FRESH_SAVE, best: { 0: 1, 1: 1 } };

      // Act
      const label = bestDiffLabel(save);

      // Assert
      expect(label).toContain(DIFFS[0].n);
      if (DIFFS.length > 1) {
        expect(label).toContain(DIFFS[1].n);
        expect(label).toContain(' ');
      }
    });
  });
});

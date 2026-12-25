// DraftProcessor のテスト

import { startDraft, updateDraftTimer, moveCursor, applyDraftResults } from './draft-processor';
import { createDeck, selectCard } from '../domain/card/deck';
import { createTestCard, createTestDeck, createTestPlayer } from '../__tests__/helpers/test-factories';

describe('DraftProcessor', () => {
  describe('startDraft', () => {
    it('ドラフト状態を正しく初期化する', () => {
      const state = startDraft(2, 0, 1000);
      expect(state.active).toBe(true);
      expect(state.completedLap).toBe(2);
      expect(state.triggerPlayer).toBe(0);
      expect(state.currentPlayer).toBe(0);
      expect(state.confirmed).toBe(false);
      expect(state.timer).toBe(15);
    });
  });

  describe('updateDraftTimer', () => {
    it('経過時間分タイマーが減少する', () => {
      const state = startDraft(1, 0, 1000);
      const updated = updateDraftTimer(state, 2000);
      expect(updated.timer).toBeCloseTo(14);
    });

    it('タイマーが 0 以下にならない', () => {
      const state = startDraft(1, 0, 1000);
      const updated = updateDraftTimer(state, 20000);
      expect(updated.timer).toBeLessThanOrEqual(0);
    });
  });

  describe('moveCursor', () => {
    it('左で インデックスが減少する', () => {
      expect(moveCursor(1, 'left', 3)).toBe(0);
    });

    it('右で インデックスが増加する', () => {
      expect(moveCursor(1, 'right', 3)).toBe(2);
    });

    it('0 より下にはならない', () => {
      expect(moveCursor(0, 'left', 3)).toBe(0);
    });

    it('手札サイズ - 1 より上にはならない', () => {
      expect(moveCursor(2, 'right', 3)).toBe(2);
    });
  });

  describe('applyDraftResults', () => {
    it('選んだカードの効果が、対象のプレイヤーだけに反映される', () => {
      // Arrange: シールドを1枚選んだデッキ
      const shield = createTestCard({ id: 'DEF_02', effect: { shieldCount: 1 } });
      const deck = selectCard(Math.random, createTestDeck({ hand: [shield] }), 'DEF_02');
      const players = [createTestPlayer(), createTestPlayer({ isCpu: true, name: 'CPU' })];

      // Act
      const [p1, cpu] = applyDraftResults(players, [deck, createDeck(Math.random)], 0);

      // Assert
      expect(deck.history).toHaveLength(1);
      expect(p1.activeCards).toEqual([{ shieldCount: 1 }]);
      expect(p1.shieldCount).toBe(players[0].shieldCount + 1);
      expect(cpu).toBe(players[1]);
    });
  });
});

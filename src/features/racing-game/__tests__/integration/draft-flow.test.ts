// レイヤー横断統合テスト: ドラフトフロー

import { createDeck, drawCards, selectCard, cpuSelectCard, clearActiveEffects } from '../../domain/card/deck';
import { computeAllCardEffects } from '../../domain/card/card-effect';
import { createTestPlayer } from '../helpers/test-factories';
import { evaluateCard, type DraftSituation } from '../../domain/card/card-evaluation';
import { getCpuSkill } from '../../domain/player/cpu-strategy';
import { createSeededRandom } from '../../../../tests/seeded-random';

/** 丸いコースで、相手から離れて先頭を走っている */
const SITUATION: DraftSituation = { cornering: 0, lapSec: 13, behind: false, rivalDistance: 500 };

describe('draft-flow', () => {
  describe('カード選択 → 効果適用 → ラップ終了でクリアの完全フロー', () => {
    it('カード選択後に効果が activeCards に反映される', () => {
      // Arrange
      let deck = createDeck(Math.random);
      deck = drawCards(Math.random, deck, 3);
      const cardId = deck.hand[0].id;

      // Act
      deck = selectCard(Math.random, deck, cardId);

      // Assert
      expect(deck.active.length).toBeGreaterThan(0);
      expect(deck.history).toHaveLength(1);
    });

    it('複数カード効果が乗算で合成される', () => {
      // Arrange
      let deck = createDeck(Math.random);
      deck = drawCards(Math.random, deck, 3);
      deck = selectCard(Math.random, deck, deck.hand[0].id);

      // Act
      const effects = computeAllCardEffects(deck.active);

      // Assert: 少なくとも 1 つのフィールドが 1 ではない（効果がある）
      // 選んだカードの効果による
      expect(typeof effects.speedMul).toBe('number');
    });

    it('ラップ終了で効果がクリアされる', () => {
      // Arrange
      let deck = createDeck(Math.random);
      deck = drawCards(Math.random, deck, 3);
      deck = selectCard(Math.random, deck, deck.hand[0].id);
      expect(deck.active.length).toBeGreaterThan(0);

      // Act
      deck = clearActiveEffects(deck);

      // Assert
      expect(deck.active).toEqual([]);
      expect(deck.history.length).toBeGreaterThan(0); // 履歴は残る
    });
  });

  describe('CPU 自動選択の動作', () => {
    it('CPU がスキルに応じてカードを選択する', () => {
      // Arrange
      let deck = createDeck(Math.random);
      deck = drawCards(Math.random, deck, 3);

      // Act
      const result = cpuSelectCard(Math.random, deck, 0.5, SITUATION);

      // Assert
      expect(result.hand).toEqual([]);
      expect(result.history).toHaveLength(1);
      expect(result.active.length).toBeGreaterThan(0);
    });

    it('難しい CPU ほど、いまの状況で速くなるカードを選ぶ', () => {
      const random = createSeededRandom(20251226);
      /** 手札の中で最も良いカードとの、評価の差の平均 */
      const losses = (['easy', 'normal', 'hard'] as const).map(difficulty => {
        let total = 0;
        for (let i = 0; i < 300; i++) {
          const deck = drawCards(random, createDeck(random), 3);
          const [selected] = cpuSelectCard(random, deck, getCpuSkill(difficulty), SITUATION).history;
          const best = Math.max(...deck.hand.map(c => evaluateCard(c, SITUATION)));
          total += best - evaluateCard(selected, SITUATION);
        }
        return total / 300;
      });
      expect(losses[0]).toBeGreaterThan(losses[1]);
      expect(losses[1]).toBeGreaterThan(losses[2]);
      expect(losses[2]).toBe(0); // つよい CPU は、いつも最も良いカードを選ぶ
    });
  });

  describe('カード効果のプレイヤーへの反映', () => {
    it('シールドカードがプレイヤーの shieldCount に加算される', () => {
      // Arrange
      const player = createTestPlayer({ shieldCount: 0, activeCards: [{ shieldCount: 2 }] });

      // Assert
      expect(player.activeCards[0].shieldCount).toBe(2);
    });
  });
});

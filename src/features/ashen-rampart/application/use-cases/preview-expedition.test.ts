import { previewExpeditionStages } from './preview-expedition';
import { startExpedition } from './start-expedition';
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';

describe('previewExpeditionStages', () => {
  it('同じシードなら startExpedition のステージと一致する', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const preview = previewExpeditionStages(seed, createSeededRandom).map((s) => s.id);
      const started = startExpedition(PRESET_DECKS.swift.cards, seed, createSeededRandom).stages.map((s) => s.id);
      expect(preview).toEqual(started);
    }
  });

  it('デッキが違っても同じシードなら同じステージ', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const ids = (deck: readonly string[]) =>
        startExpedition(deck, seed, createSeededRandom).stages.map((s) => s.id);
      const swift = ids(PRESET_DECKS.swift.cards);
      expect(ids(PRESET_DECKS.heavy.cards)).toEqual(swift);
      expect(ids(PRESET_DECKS.balanced.cards)).toEqual(swift);
      expect(previewExpeditionStages(seed, createSeededRandom).map((s) => s.id)).toEqual(swift);
    }
  });

  it('層1→2→3 の順に3ステージを返す', () => {
    expect(previewExpeditionStages(7, createSeededRandom).map((s) => s.tier)).toEqual([1, 2, 3]);
  });
});

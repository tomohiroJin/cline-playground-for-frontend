import { OFFER_SIZE, buildOffer, applyAcquisition } from './acquisition';
import { PRESET_DECKS, CARD_IDS } from '../cards/card-pool';
import { upgradedIdOf, isUpgradedId, upgradeBaseIdOf } from '../cards/card-upgrade';
import { createExpedition, completeStage, presentOffer, chooseAcquisition } from './expedition-state';
import { PROVISIONAL_STAGES } from './stage-pool';

const rngOf = (values: readonly number[]): (() => number) => {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
};

/** さまざまな乱数の列（同じ rng 列の偶然に依存しないため） */
const rngVariants = (count: number): (() => number)[] =>
  Array.from({ length: count }, (_, i) =>
    rngOf([i / count, ((i * 7 + 3) % count) / count, ((i * 13 + 5) % count) / count])
  );

const swift = PRESET_DECKS.swift.cards;
const heavy = PRESET_DECKS.heavy.cards;
const presets: readonly (readonly [string, readonly string[]])[] = [
  ['速攻型', swift],
  ['重厚型', heavy],
];

describe('buildOffer（強化の3択）', () => {
  it('OFFER_SIZE は 3', () => {
    expect(OFFER_SIZE).toBe(3);
  });

  it.each(presets)('%s: 3択はデッキにある札の基の id から3つ・重複なし', (_, deck) => {
    const names = new Set(deck);
    rngVariants(50).forEach((rng) => {
      const offer = buildOffer(deck, rng);
      expect(offer).toHaveLength(OFFER_SIZE);
      expect(new Set(offer).size).toBe(OFFER_SIZE);
      offer.forEach((id) => {
        expect(names.has(id)).toBe(true);
        expect(isUpgradedId(id)).toBe(false);
      });
    });
  });

  it('デッキに無い札は候補に出ない（新しい札を足す獲得ではない）', () => {
    const offered = new Set<string>();
    rngVariants(200).forEach((rng) => buildOffer(swift, rng).forEach((id) => offered.add(id)));
    // 速攻型の名前は7種類。どの乱数でも、その7種類の外には出ない
    expect([...offered].every((id) => swift.includes(id))).toBe(true);
    expect(offered.size).toBe(new Set(swift).size);
  });

  it('候補の並びは CARD_IDS の順（rng 0 は常に CARD_IDS で最も前の名前を引く）', () => {
    const first = CARD_IDS.find((id) => swift.includes(id));
    expect(buildOffer(swift, rngOf([0]))[0]).toBe(first);
  });

  it('デッキに ballista+ があれば ballista は候補に出ない（強化は1回まで）', () => {
    const deck = swift.map((id) => (id === 'ballista' ? upgradedIdOf(id) : id));
    rngVariants(100).forEach((rng) => {
      const offer = buildOffer(deck, rng);
      expect(offer).not.toContain('ballista');
      expect(offer).not.toContain('ballista+');
    });
  });

  it('名前が3種類未満なら、あるだけ返す', () => {
    const deck = [...Array(6).fill('reactor'), ...Array(6).fill('ballista')] as string[];
    expect(buildOffer(deck, rngOf([0.5])).sort()).toEqual(['ballista', 'reactor']);
  });

  it('すべて強化済みなら空（useExpedition の「候補0枚」に落ちる）', () => {
    const deck = swift.map(upgradedIdOf);
    expect(buildOffer(deck, rngOf([0.5]))).toEqual([]);
  });

  it('徴発（retired）はデッキにあっても候補に出ない', () => {
    const deck = [...swift.slice(0, 11), 'levy'];
    rngVariants(100).forEach((rng) => expect(buildOffer(deck, rng)).not.toContain('levy'));
  });

  it('同じ rng 列からは同じ提示（決定的）', () => {
    expect(buildOffer(swift, rngOf([0.2, 0.6, 0.8]))).toEqual(
      buildOffer(swift, rngOf([0.2, 0.6, 0.8]))
    );
  });

  it('rng が 1 を返しても提示が壊れない（丸めのガード）', () => {
    const offer = buildOffer(swift, rngOf([1]));
    expect(offer).toHaveLength(OFFER_SIZE);
    offer.forEach((id) => expect(id).toBeDefined());
  });

  it('提示の3つは互いに異なる（rng を定数にしても候補が縮む）', () => {
    const offer = buildOffer(swift, rngOf([0.5, 0.5, 0.5]));
    expect(new Set(offer).size).toBe(OFFER_SIZE);
  });

  it.each(presets)('%s: 1回目に強化した札は2回目の3択に出ない（chooseAcquisition を通す）', (_, deck) => {
    const stages = [PROVISIONAL_STAGES[0]!, PROVISIONAL_STAGES[2]!, PROVISIONAL_STAGES[4]!];
    rngVariants(30).forEach((rng) => {
      let exp = completeStage(createExpedition(1, deck, stages), { won: true, lifeLeft: 9 });
      exp = presentOffer(exp, buildOffer(exp.deckCards, rng));
      const chosen = exp.offer[0]!;
      exp = chooseAcquisition(exp, chosen);
      exp = completeStage(exp, { won: true, lifeLeft: 9 });
      const second = buildOffer(exp.deckCards, rng);
      expect(second).not.toContain(chosen);
      expect(second.length).toBeGreaterThan(0);
    });
  });
});

describe('applyAcquisition（強化）', () => {
  const deck = [
    'ballista', 'ballista', 'reactor', 'ballista', 'stone-wall', 'reactor',
    'arrow-tower', 'arrow-tower', 'cannon-tower', 'spike-trap', 'piercer', 'reactor',
  ];

  it('選んだ名前の札がすべて + になり、枚数と順は同じ', () => {
    const after = applyAcquisition(deck, ['ballista', 'reactor', 'piercer'], 'ballista');
    expect(after).toHaveLength(12);
    expect(after.filter((id) => id === 'ballista+')).toHaveLength(3);
    expect(after).not.toContain('ballista');
    expect(after.map(upgradeBaseIdOf)).toEqual(deck);
    // 選ばなかった名前は変わらない
    expect(after.filter((id) => id === 'reactor')).toHaveLength(3);
  });

  it('元のデッキを変更しない（不変）', () => {
    const copy = [...deck];
    applyAcquisition(deck, ['ballista'], 'ballista');
    expect(deck).toEqual(copy);
  });

  it('提示に無い札を選ぶと契約違反として例外', () => {
    expect(() => applyAcquisition(deck, ['ballista'], 'reactor')).toThrow(
      '提示されていないカードです'
    );
  });
});

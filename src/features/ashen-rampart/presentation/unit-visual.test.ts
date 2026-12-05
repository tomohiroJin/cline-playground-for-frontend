/**
 * カードの視覚表現のテスト
 *
 * 札の見分けは札の絵（art/card-art.test.tsx で14種が互いに違うことを検査）が受け持つ。
 * ここでは役割・大きさ（コスト）・ラベルの導出を見る。
 */
import { getUnitVisual, roleLabelOf, roleOf, sizePctOf } from './unit-visual';
import { CARD_IDS, getCardDefinition } from '../domain/cards/card-pool';

describe('unit-visual の網羅', () => {
  it('14種すべてに視覚表現が引ける', () => {
    expect(CARD_IDS).toHaveLength(14);
    CARD_IDS.forEach((id) => expect(() => getUnitVisual(id)).not.toThrow());
  });

  it('未知のカードIDは契約違反として例外', () => {
    expect(() => getUnitVisual('unknown-card')).toThrow();
  });
});

describe('roleOf', () => {
  it.each([
    ['arrow-tower', 'attacker'],
    ['ballista', 'attacker'],
    ['cannon-tower', 'attacker'],
    ['piercer', 'attacker'],
    ['catapult', 'attacker'],
    ['beacon', 'support'],
    ['forge', 'support'],
    ['stone-wall', 'wall'],
    ['spike-trap', 'trap'],
    ['snare-net', 'trap'],
    ['reactor', 'reactor'],
    ['ember-blast', 'ember'],
    ['mud-time', 'spell'],
    ['levy', 'levy'],
  ])('%s は %s', (cardId, expected) => {
    expect(roleOf(getCardDefinition(cardId))).toBe(expected);
  });
});

describe('sizePctOf', () => {
  it('コスト0が最小45%、コスト5が最大85%', () => {
    expect(sizePctOf(0)).toBe(45);
    expect(sizePctOf(5)).toBe(85);
  });

  it('コストが1上がるごとに8%widen する', () => {
    expect(sizePctOf(3) - sizePctOf(2)).toBe(8);
  });
});

describe('形とラベル', () => {
  it('石壁だけが横長プレート', () => {
    expect(getUnitVisual('stone-wall').isWide).toBe(true);
    expect(getUnitVisual('arrow-tower').isWide).toBe(false);
  });

  it('役割の日本語ラベルが引ける（aria-label 用）', () => {
    expect(roleLabelOf('attacker')).toBe('攻撃塔');
    expect(roleLabelOf('reactor')).toBe('魔力炉');
  });
});

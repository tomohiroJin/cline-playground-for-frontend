/**
 * 強化した札の定義のテスト（反復7・強化の設計書 §5）
 *
 * 期待値は基の定義の値から規則で計算する（定数を写さない）。
 * 基の値が変わっても、規則が守られているかを確かめ続けるため。
 */
import type { CardDefinition } from './card-definition';
import { axesOfCard } from './axis-of-card';
import { availabilityOf, CARD_IDS, getCardDefinition } from './card-pool';
import {
  isUpgradedId,
  upgradeBaseIdOf,
  upgradeCard,
  upgradedIdOf,
  UPGRADE_SUFFIX,
} from './card-upgrade';

/** 浮動小数の誤差を除いて切り上げる（期待値の計算用。10×1.3 を 14 にしない） */
const ceilScaled = (value: number, factor: number): number =>
  Math.ceil(Number((value * factor).toFixed(9)));

const tower = (card: CardDefinition) => {
  if (!card.tower) throw new Error(`${card.id} は塔ではありません`);
  return card.tower;
};

describe('強化の id の規則', () => {
  it('接尾辞は + である', () => {
    expect(UPGRADE_SUFFIX).toBe('+');
  });

  it('upgradedIdOf は基の id に + を付ける', () => {
    expect(upgradedIdOf('ballista')).toBe('ballista+');
  });

  it('upgradedIdOf は二重に + を付けない', () => {
    expect(() => upgradedIdOf('ballista+')).toThrow();
  });

  it('isUpgradedId は + の id だけを見分ける', () => {
    expect(isUpgradedId('ballista+')).toBe(true);
    expect(isUpgradedId('ballista')).toBe(false);
  });

  it('upgradeBaseIdOf は + を外し、無ければそのまま返す', () => {
    expect(upgradeBaseIdOf('ballista+')).toBe('ballista');
    expect(upgradeBaseIdOf('ballista')).toBe('ballista');
  });

  it('upgradeCard は強化済みの札をさらに強化しない', () => {
    expect(() => upgradeCard(getCardDefinition('ballista+'))).toThrow();
  });
});

describe('強化した札の定義（共通）', () => {
  const upgradable = CARD_IDS.filter((id) => availabilityOf(id) !== 'retired');

  it.each(upgradable)('%s の強化はコストが同じで名前に + が付く', (id) => {
    const base = getCardDefinition(id);
    const up = getCardDefinition(upgradedIdOf(id));
    expect(up.id).toBe(`${id}+`);
    expect(up.cost).toBe(base.cost);
    expect(up.name).toBe(`${base.name}+`);
    expect(up.type).toBe(base.type);
    expect(up.availability).toBe(base.availability);
  });

  it.each(upgradable)('%s の強化の説明は基の説明に「強化済み」を足したもの', (id) => {
    const base = getCardDefinition(id);
    const up = getCardDefinition(upgradedIdOf(id));
    expect(up.description).toBe(`${base.description}（強化済み。数値は能力表示で確かめる）`);
  });

  it('基の定義を書き換えない', () => {
    const base = getCardDefinition('ballista');
    const before = JSON.stringify(base);
    upgradeCard(base);
    expect(JSON.stringify(base)).toBe(before);
  });
});

describe('強化した札の数値（攻撃塔）', () => {
  const attackers = ['arrow-tower', 'ballista', 'cannon-tower', 'catapult', 'piercer'];

  it.each(attackers)('%s+ は攻撃 ceil(×1.4)・HP ceil(×1.3)、ほかは同じ', (id) => {
    const base = tower(getCardDefinition(id));
    const up = tower(getCardDefinition(upgradedIdOf(id)));
    expect(up).toEqual({
      ...base,
      damage: ceilScaled(base.damage, 1.4),
      hp: ceilScaled(base.hp, 1.3),
    });
  });

  it('弩砲+ は攻撃 13・HP 16（9×1.4=12.6・12×1.3=15.6 の切り上げ）', () => {
    const up = tower(getCardDefinition('ballista+'));
    expect(up.damage).toBe(13);
    expect(up.hp).toBe(16);
  });

  it('投石機+ の HP は 13（10×1.3 の浮動小数の誤差で 14 にしない）', () => {
    expect(tower(getCardDefinition('catapult+')).hp).toBe(13);
  });

  it('弩砲+ は heavy-hit の軸を持つ（攻撃 13 ≥ 12。意図した変化）', () => {
    expect(axesOfCard(getCardDefinition('ballista'))).not.toContain('heavy-hit');
    expect(axesOfCard(getCardDefinition('ballista+'))).toContain('heavy-hit');
  });
});

describe('強化した札の数値（支援塔・石壁）', () => {
  it('篝火+ は火力の強化 ×1.5（丸めない）・HP ceil(×1.3)、攻撃 0 のまま', () => {
    const base = tower(getCardDefinition('beacon'));
    const up = tower(getCardDefinition('beacon+'));
    expect(up).toEqual({
      ...base,
      hp: ceilScaled(base.hp, 1.3),
      aura: { towerDamageBonus: (base.aura?.towerDamageBonus ?? 0) * 1.5 },
    });
  });

  it('鍛冶場+ は射程の強化 ×1.5（丸めない）・HP ceil(×1.3)、攻撃 0 のまま', () => {
    const base = tower(getCardDefinition('forge'));
    const up = tower(getCardDefinition('forge+'));
    expect(up.damage).toBe(0);
    expect(up.hp).toBe(ceilScaled(base.hp, 1.3));
    expect(up.aura?.towerRangeBonus).toBeCloseTo((base.aura?.towerRangeBonus ?? 0) * 1.5, 10);
    expect(up.aura?.towerDamageBonus).toBeUndefined();
  });

  it('篝火+ の火力の強化は 0.375（0.38 に丸めない）、鍛冶場+ の射程の強化は 0.9', () => {
    expect(tower(getCardDefinition('beacon+')).aura?.towerDamageBonus).toBe(0.375);
    expect(tower(getCardDefinition('forge+')).aura?.towerRangeBonus).toBe(0.9);
  });

  it('石壁+ は HP ceil(×1.6) だけが変わる', () => {
    const base = tower(getCardDefinition('stone-wall'));
    const up = tower(getCardDefinition('stone-wall+'));
    expect(up).toEqual({ ...base, hp: ceilScaled(base.hp, 1.6) });
  });
});

describe('強化した札の数値（魔力炉・罠・業火・呪文）', () => {
  it('魔力炉+ はマナを生む間隔 round(×0.6)、生む量は同じ', () => {
    const base = getCardDefinition('reactor').reactor;
    const up = getCardDefinition('reactor+').reactor;
    expect(up).toEqual({ ...base, intervalTicks: Math.round((base?.intervalTicks ?? 0) * 0.6) });
  });

  it('棘罠+ はダメージ ceil(×1.4)・回数 +1', () => {
    const base = getCardDefinition('spike-trap').trap;
    const up = getCardDefinition('spike-trap+').trap;
    expect(up).toEqual({
      ...base,
      damage: ceilScaled(base?.damage ?? 0, 1.4),
      uses: (base?.uses ?? 0) + 1,
    });
  });

  it('落網+ は地上化 round(×1.5)・回数 +1、ダメージ 0 のまま', () => {
    const base = getCardDefinition('snare-net').trap;
    const up = getCardDefinition('snare-net+').trap;
    expect(up).toEqual({
      ...base,
      damage: 0,
      uses: (base?.uses ?? 0) + 1,
      groundedTicks: Math.round((base?.groundedTicks ?? 0) * 1.5),
    });
  });

  it('業火+ はダメージ ceil(×1.4)・クールダウン round(×0.8)、半径は同じ', () => {
    const base = getCardDefinition('ember-blast').ember;
    const up = getCardDefinition('ember-blast+').ember;
    expect(up).toEqual({
      ...base,
      damage: ceilScaled(base?.damage ?? 0, 1.4),
      cooldownTicks: Math.round((base?.cooldownTicks ?? 0) * 0.8),
    });
  });

  it('時泥+ は効果の時間 round(×1.5)、遅さの倍率は同じ', () => {
    const base = getCardDefinition('mud-time').spell;
    const up = getCardDefinition('mud-time+').spell;
    expect(up).toEqual({
      ...base,
      durationTicks: Math.round((base?.durationTicks ?? 0) * 1.5),
    });
  });
});

import { aPlayer } from '../../__tests__/builders/player-builder';
import { createSeededRandom } from '../../../../tests/seeded-random';
import { GAME_BALANCE } from '../config/game-balance';
import { applyStageReward } from './progression-service';
import { RandomProvider } from '../ports/random-provider';
import { createPlayer } from '../entities/player';
import { PerkType, PlayerClass, StatType, UpgradeId } from '../types/player';
import { applyUpgrade, drawUpgradeOffer, ensureUpgradeOffer, findPerk, getUpgradePool } from './upgrade-service';

/** 種から決まる乱数 */
const seeded = (seed: number): RandomProvider => {
  const random = createSeededRandom(seed);
  return {
    random,
    randomInt: (min, max) => Math.floor(random() * (max - min)) + min,
    pick: array => array[Math.floor(random() * array.length)],
    shuffle: array =>
      array.map(value => ({ value, order: random() })).sort((a, b) => a.order - b.order).map(({ value }) => value),
  };
};
const key = (offer: readonly UpgradeId[]) => [...offer].sort().join();
const warrior = createPlayer(1, 1, PlayerClass.WARRIOR);
const thief = createPlayer(1, 1, PlayerClass.THIEF);

describe('強化の候補', () => {
  it('毎回3つを重複なく出し、続けて同じ組は出さない', () => {
    const random = seeded(1);
    let offer: readonly UpgradeId[] = [];
    for (let i = 0; i < 300; i++) {
      const next = drawUpgradeOffer(warrior, offer, random);
      expect(new Set(next).size).toBe(3);
      expect(key(next)).not.toBe(key(offer));
      offer = next;
    }
  });

  it('引き直しが必要な乱数でも、前回と違う組になる', () => {
    const inOrder: RandomProvider = { ...seeded(1), shuffle: array => [...array] };
    const first = drawUpgradeOffer(warrior, [], inOrder);
    expect(key(drawUpgradeOffer(warrior, first, inOrder))).not.toBe(key(first));
  });

  it('種が違えば最初の組も変わり、種が同じなら同じ組になる', () => {
    const firsts = Array.from({ length: 20 }, (_, seed) => key(drawUpgradeOffer(warrior, [], seeded(seed))));
    expect(new Set(firsts).size).toBeGreaterThan(5);
    expect(key(drawUpgradeOffer(warrior, [], seeded(3)))).toBe(firsts[3]);
  });

  it('戦士と盗賊では、出うる候補が異なる', () => {
    const only = (a: UpgradeId[], b: UpgradeId[]) => a.filter(id => !b.includes(id));
    expect(only(getUpgradePool(warrior), getUpgradePool(thief))).toEqual([PerkType.HEAVY_BLOW, PerkType.LAST_STAND]);
    expect(only(getUpgradePool(thief), getUpgradePool(warrior))).toEqual([PerkType.AMBUSH, PerkType.AFTERIMAGE]);
  });

  it('習得済みの特性と、上限に達した能力値は出さない', () => {
    const player = aPlayer().withStats({ attackRange: 3 }).build();
    const pool = getUpgradePool(applyUpgrade(player, PerkType.KILL_HEAL));
    expect(pool).not.toContain(PerkType.KILL_HEAL);
    expect(pool).not.toContain(StatType.ATTACK_RANGE);
  });

  it('候補が3つ未満になっても、残りを出せる', () => {
    const maxed = getUpgradePool(warrior).filter(id => findPerk(id)).reduce(
      applyUpgrade,
      aPlayer().withStats({ attackRange: 3, moveSpeed: 8, attackSpeed: 0.5, healBonus: 5 }).build()
    );
    expect(drawUpgradeOffer(maxed, [StatType.ATTACK_POWER], seeded(1))).toEqual([StatType.ATTACK_POWER]);
  });

  it.each([PlayerClass.WARRIOR, PlayerClass.THIEF])('%s: 最大レベルまで、どう選んでも候補が尽きない', playerClass => {
    const random = seeded(7);
    let player = createPlayer(1, 1, playerClass);
    // 層の合間の報酬も、すべて能力値に使った場合
    for (const reward of ['attack_power', 'attack_power', 'attack_range', 'attack_range'] as const) player = applyStageReward(player, reward);
    while (player.level < GAME_BALANCE.player.maxLevel) {
      const offer = drawUpgradeOffer(player, [], random);
      expect(offer.length).toBeGreaterThan(0);
      player = applyUpgrade(player, offer[0]);
    }
  });

  it('開き直しても候補は変わらず、選べないものが混じったときだけ引き直す', () => {
    const offer = [StatType.ATTACK_RANGE, StatType.ATTACK_POWER, PerkType.KILL_HEAL];
    expect(ensureUpgradeOffer(warrior, offer, seeded(1))).toBe(offer);
    const capped = aPlayer().withStats({ attackRange: 3 }).build();
    expect(ensureUpgradeOffer(capped, offer, seeded(1))).not.toContain(StatType.ATTACK_RANGE);
  });
});

describe('強化の適用', () => {
  it('特性を習得してレベルが上がる', () => {
    expect(applyUpgrade(warrior, PerkType.HEAVY_BLOW)).toMatchObject({ level: 2, perks: [PerkType.HEAVY_BLOW] });
  });

  it('同じ職業でも、振り方が違えば最終的な能力が変わる', () => {
    const build = (ids: UpgradeId[]) => ids.reduce(applyUpgrade, warrior);
    const power = build([StatType.ATTACK_POWER, StatType.ATTACK_POWER, PerkType.LAST_STAND]);
    const mobile = build([StatType.MOVE_SPEED, StatType.HEAL_BONUS, PerkType.KILL_HEAL]);
    expect(power.level).toBe(mobile.level);
    expect(power.stats).not.toEqual(mobile.stats);
    expect(power.perks).not.toEqual(mobile.perks);
  });
});

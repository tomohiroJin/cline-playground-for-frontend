/**
 * 台座モデルのテスト
 *
 * 状態バーは常に1本で、意味は役割が決める（設計書 §5.1）。
 * 守り手=残HP、罠=残り回数、燠=再点火の進捗、炉=マナ生成の進捗。
 */
import { buildPlates, ghostPlateOf } from './board-plates';
import { getUnitVisual } from './unit-visual';
import { getCardDefinition } from '../domain/cards/card-pool';
import type { CombatState, PlacedUnit, PlacedTrap, PlacedReactor, PlacedEmber } from '../domain/combat/combat-state';
import { createCombatState } from '../domain/combat/combat-state';
import type { DeckState } from '../domain/cards/deck';
import { PLAINS_MAP } from '../domain/board/stage-map';

/**
 * テスト用に必要な部分だけ持つ CombatState を組む
 *
 * 最小限の有効な DeckState で createCombatState を初期化し、
 * spread で overrides を適用する。これにより TypeScript は完全な
 * CombatState を保証し、as キャストを避けられる。
 */
const stateWith = (overrides: {
  units?: PlacedUnit[];
  traps?: PlacedTrap[];
  reactors?: PlacedReactor[];
  embers?: PlacedEmber[];
  events?: CombatState['events'];
}): CombatState => {
  const emptyDeck: DeckState = { drawPile: [], hand: [], graveyard: [] };
  const base = createCombatState(emptyDeck, []);
  return {
    ...base,
    units: overrides.units ?? [],
    traps: overrides.traps ?? [],
    reactors: overrides.reactors ?? [],
    embers: overrides.embers ?? [],
    events: overrides.events ?? [],
  };
};

describe('buildPlates', () => {
  it('守り手のバーは残HPを表す', () => {
    const plates = buildPlates(
      stateWith({
        units: [
          { cardId: 'arrow-tower', pos: { x: 1, y: 1 }, hp: 4, maxHp: 8, cooldownLeft: 0 },
        ],
      })
    );
    expect(plates).toHaveLength(1);
    expect(plates[0].statusNow).toBe(4);
    expect(plates[0].statusMax).toBe(8);
    expect(plates[0].statusLabel).toBe('弓兵 の耐久');
    expect(plates[0].statusKind).toBe('hp');
    expect(plates[0].cardId).toBe('arrow-tower');
  });

  it('罠のバーは残り発動回数を表す', () => {
    const plates = buildPlates(
      stateWith({
        traps: [{ cardId: 'spike-trap', pos: { x: 2, y: 2 }, usesLeft: 2, hitEnemyIds: [] }],
      })
    );
    expect(plates[0].statusNow).toBe(2);
    expect(plates[0].statusMax).toBe(3);
    expect(plates[0].statusLabel).toBe('棘罠 の残り回数');
    expect(plates[0].statusKind).toBe('uses');
  });

  it('燠火のバーは再点火までの進捗を表す（残りではなく経過）', () => {
    const plates = buildPlates(
      stateWith({ embers: [{ cardId: 'ember-blast', pos: { x: 3, y: 3 }, cooldownLeft: 0 }] })
    );
    // cooldownLeft 0 = 再点火可能 = 満タン
    expect(plates[0].statusNow).toBe(plates[0].statusMax);
    expect(plates[0].visual.role).toBe('ember');
  });

  it('燠火のバーは途中の値でも「経過」を表す（満タンの不動点だけで通らない）', () => {
    // 満タン（cooldownLeft 0）だけを与えると、`now: cooldown - cooldownLeft` を
    // `now: cooldown` に変えても両方のアサーションが成立してしまう
    // （board-plates.ts 唯一の算術が無防備。最終レビュー指摘H-2）。
    const cooldownLeft = 7;
    const plates = buildPlates(stateWith({ embers: [{ cardId: 'ember-blast', pos: { x: 3, y: 3 }, cooldownLeft }] }));
    const cooldown = getCardDefinition('ember-blast').ember!.cooldownTicks;
    expect(plates[0].statusMax).toBe(cooldown);
    expect(plates[0].statusNow).toBe(cooldown - cooldownLeft);
    // 残りを直接出しているのではなく、経過を出していること
    expect(plates[0].statusNow).not.toBe(cooldownLeft);
  });

  it('再点火可能な燠火（cooldownLeft === 0）は isReady になる', () => {
    // use-ashen-rampart-game.ts の interactCell がタップで再点火する条件と
    // 一字一句同じ（`ember.cooldownLeft === 0`）。ここがずれると、
    // 「今操作できる」という合図が嘘をつくことになる。
    const plates = buildPlates(stateWith({ embers: [{ cardId: 'ember-blast', pos: { x: 3, y: 3 }, cooldownLeft: 0 }] }));
    expect(plates[0].isReady).toBe(true);
  });

  it('再点火待ちの燠火（cooldownLeft > 0）は isReady にならない', () => {
    const plates = buildPlates(stateWith({ embers: [{ cardId: 'ember-blast', pos: { x: 3, y: 3 }, cooldownLeft: 5 }] }));
    expect(plates[0].isReady).toBe(false);
  });

  it('魔力炉はバーが満タン（ticksToMana === 0）でも isReady にならない', () => {
    // 炉のバーも100%まで満ちるが、それはマナが生まれる合図であって
    // プレイヤーの操作を待つ合図ではない。isReady を「バーが満タンか」で
    // 汎用的に判定すると、炉まで光ってしまい燠の合図がノイズに埋もれる
    // （このテストはその実装を捕まえるためにある）。
    const plates = buildPlates(stateWith({ reactors: [{ cardId: 'reactor', pos: { x: 4, y: 4 }, ticksToMana: 0 }] }));
    expect(plates[0].statusNow).toBe(plates[0].statusMax);
    expect(plates[0].isReady).toBe(false);
  });

  it('魔力炉のバーは次のマナ生成までの進捗を表す', () => {
    const plates = buildPlates(
      stateWith({ reactors: [{ cardId: 'reactor', pos: { x: 4, y: 4 }, ticksToMana: 0 }] })
    );
    expect(plates[0].statusNow).toBe(plates[0].statusMax);
    expect(plates[0].statusLabel).toBe('魔力炉 のマナ生成');
    expect(plates[0].statusKind).toBe('progress');
  });

  it('魔力炉のバーは途中の値でも「経過」を表す（満タンの不動点だけで通らない）', () => {
    const ticksToMana = 9;
    const plates = buildPlates(stateWith({ reactors: [{ cardId: 'reactor', pos: { x: 4, y: 4 }, ticksToMana }] }));
    const interval = getCardDefinition('reactor').reactor!.intervalTicks;
    expect(plates[0].statusMax).toBe(interval);
    expect(plates[0].statusNow).toBe(interval - ticksToMana);
    expect(plates[0].statusNow).not.toBe(ticksToMana);
  });

  it('強化した魔力炉の台座は reactor+ の id を持ち、バーの最大値は 36', () => {
    const plates = buildPlates(
      stateWith({ reactors: [{ cardId: 'reactor+', pos: { x: 4, y: 4 }, ticksToMana: 10 }] })
    );
    expect(plates[0].cardId).toBe('reactor+');
    expect(plates[0].statusMax).toBe(36);
    expect(plates[0].statusNow).toBe(36 - 10);
    expect(plates[0].statusLabel).toBe('魔力炉+ のマナ生成');
  });

  it('強化した燠火の台座は ember-blast+ の id を持ち、バーの最大値は 240', () => {
    const plates = buildPlates(
      stateWith({ embers: [{ cardId: 'ember-blast+', pos: { x: 3, y: 3 }, cooldownLeft: 40 }] })
    );
    expect(plates[0].cardId).toBe('ember-blast+');
    expect(plates[0].statusMax).toBe(240);
    expect(plates[0].statusNow).toBe(240 - 40);
    expect(plates[0].statusLabel).toBe('業火+ の再点火');
    expect(plates[0].statusKind).toBe('progress');
  });

  it('この tick に撃った攻撃塔は isFiring になる', () => {
    const unit = { cardId: 'arrow-tower', pos: { x: 1, y: 1 }, hp: 8, maxHp: 8, cooldownLeft: 3 };
    const shot = {
      kind: 'shot' as const,
      unitIndex: 0,
      targetId: 1,
      auraDamageBonus: 0,
      beyondBaseRange: false,
    };
    const fired = buildPlates(stateWith({ units: [unit], events: [shot] }));
    const idle = buildPlates(stateWith({ units: [unit], events: [] }));
    expect(fired[0].isFiring).toBe(true);
    expect(idle[0].isFiring).toBe(false);
  });

  it('別の守り手が撃っても自分は isFiring にならない（index で対応づける）', () => {
    const plates = buildPlates(
      stateWith({
        units: [
          { cardId: 'stone-wall', pos: { x: 1, y: 1 }, hp: 60, maxHp: 60, cooldownLeft: 0 },
          { cardId: 'arrow-tower', pos: { x: 2, y: 1 }, hp: 8, maxHp: 8, cooldownLeft: 3 },
        ],
        events: [
          { kind: 'shot', unitIndex: 1, targetId: 1, auraDamageBonus: 0, beyondBaseRange: false },
        ],
      })
    );
    expect(plates[0].isFiring).toBe(false);
    expect(plates[1].isFiring).toBe(true);
  });

  it('4種の設置物が同時にあってもすべて台座になる', () => {
    const plates = buildPlates(
      stateWith({
        units: [{ cardId: 'ballista', pos: { x: 0, y: 0 }, hp: 12, maxHp: 12, cooldownLeft: 0 }],
        traps: [{ cardId: 'snare-net', pos: { x: 1, y: 0 }, usesLeft: 3, hitEnemyIds: [] }],
        reactors: [{ cardId: 'reactor', pos: { x: 2, y: 0 }, ticksToMana: 5 }],
        embers: [{ cardId: 'ember-blast', pos: { x: 3, y: 0 }, cooldownLeft: 10 }],
      })
    );
    expect(plates.map((p) => p.visual.role).sort()).toEqual(['attacker', 'ember', 'reactor', 'trap'].sort());
  });
});

describe('実効値（反復7 段階2・設計書 §4.3 #3）', () => {
  const unit = (cardId: string, x: number, y: number): PlacedUnit => ({
    cardId, pos: { x, y }, hp: 8, maxHp: 8, cooldownLeft: 0,
  });
  const plateAt = (units: PlacedUnit[], key: string) =>
    buildPlates(stateWith({ units }), PLAINS_MAP).find((plate) => plate.key === key);

  it('篝火の隣の弓兵は攻撃5（素4 に +1）', () => {
    expect(plateAt([unit('arrow-tower', 2, 1), unit('beacon', 1, 1)], '2,1')?.effective).toEqual({
      damage: 5, range: 1.6, auraDamageBonus: 1, auraRangeBonus: 0, isHighGround: false,
    });
  });

  it('鍛冶場の隣の弓兵は射程2.2（小数の誤差を落とす）', () => {
    expect(plateAt([unit('arrow-tower', 2, 1), unit('forge', 1, 1)], '2,1')?.effective).toMatchObject({
      range: 2.2, auraRangeBonus: 0.6,
    });
  });

  it('高台の弓兵は攻撃5（4×1.3 を丸める）で、支援の加算は0', () => {
    expect(plateAt([unit('arrow-tower', 2, 3)], '2,3')?.effective).toMatchObject({
      damage: 5, auraDamageBonus: 0, isHighGround: true,
    });
  });

  it('支援塔・壁には実効値を載せない', () => {
    const plates = buildPlates(stateWith({ units: [unit('beacon', 1, 1), unit('stone-wall', 0, 2)] }), PLAINS_MAP);
    plates.forEach((plate) => expect(plate.effective).toBeUndefined());
  });

  it('盤面を渡さなければ実効値は載らない（既存の呼び出しの互換）', () => {
    expect(buildPlates(stateWith({ units: [unit('arrow-tower', 2, 1)] }))[0]?.effective).toBeUndefined();
  });
});

describe('ghostPlateOf（乗せたマスの影の台座・画面の寸法 §3.5.2）', () => {
  it('状態バーを持たず、座標の key と札の見た目を持つ', () => {
    const plate = ghostPlateOf('ballista', { x: 2, y: 3 });
    expect(plate.statusMax).toBe(0);
    expect(plate.key).toBe('2,3');
    expect(plate.pos).toEqual({ x: 2, y: 3 });
    expect(plate.cardId).toBe('ballista');
    expect(plate.visual).toEqual(getUnitVisual('ballista'));
    expect(plate.isFiring).toBe(false);
    expect(plate.isReady).toBe(false);
  });
});

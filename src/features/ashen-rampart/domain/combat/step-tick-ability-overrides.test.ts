/**
 * 敵の能力（装甲・回復）の差し替え口（反復7 段階4・設計書 2026-12-06 §5.1 の2 / §3 `C3`）
 *
 * `C3` の反実仮想（盾衛から装甲を、癒し手から回復を取り除いた敵）を回すための口。
 * 製品の敵の表（`ENEMY_IDS`・`getEnemySpec`）は変えず、`stepTick` の4つ目の引数で渡す。
 * 省略したときは製品の動作と1ミリも変わらないこと（既存の呼び出しは3引数のまま）。
 */
import { PLAINS_MAP } from '../board/stage-map';
import { createDeck } from '../cards/deck';
import {
  createCombatState, type ActiveEnemy, type CombatState, type PlacedUnit,
} from './combat-state';
import { stepTick } from './step-tick';
import { abilitiesOf, getEnemySpec, ENEMY_IDS, type EnemyAbilityOverrides } from './enemies';
import type { WaveDefinition } from './waves';

const noWave: WaveDefinition[] = [{ startTick: 9999, entries: [] }];

const enemyOn = (
  fields: Partial<ActiveEnemy> & Pick<ActiveEnemy, 'id' | 'enemyId' | 'progress' | 'hp' | 'maxHp'>
): ActiveEnemy => ({
  spawnTick: 0, laneIndex: 0, alive: true, leaked: false, groundedUntilTick: 0,
  ...fields,
});

const tower = (cardId: string, x: number, y: number): PlacedUnit => ({
  cardId, pos: { x, y }, hp: 10, maxHp: 10, cooldownLeft: 0,
});

/** 北レーン (2,2) の盾衛と、その隣 (2,1) の弓兵（攻撃4・装甲4 なら素では通らない） */
const wardenUnderFire = (): CombatState => ({
  ...createCombatState(createDeck(['reactor'], () => 0), noWave),
  units: [tower('arrow-tower', 2, 1)],
  enemies: [enemyOn({ id: 1, enemyId: 'warden', progress: 2, hp: 45, maxHp: 45 })],
});

const HEAL = getEnemySpec('mender').heal!;

/** 次の stepTick が回復の tick になる状態。癒し手と、半径内の傷ついた雑兵 */
const menderBesideWounded = (): CombatState => ({
  ...createCombatState(createDeck(['reactor'], () => 0), noWave),
  tick: HEAL.intervalTicks - 1,
  enemies: [
    enemyOn({ id: 1, enemyId: 'mender', progress: 0.95, hp: 18, maxHp: 18 }),
    enemyOn({ id: 2, enemyId: 'grunt', progress: 1.95, hp: 10, maxHp: 20 }),
  ],
});

/** 装甲と回復を取り除いた敵（`C3` の比べる相手） */
const withoutArmorAndHeal: EnemyAbilityOverrides = new Map([
  ['warden', {}],
  ['mender', {}],
]);

describe('abilitiesOf（敵の能力の引き当て）', () => {
  it('差し替えなしなら製品の定義の装甲・回復を返す（全7種）', () => {
    ENEMY_IDS.forEach((id) => {
      const spec = getEnemySpec(id);
      expect(abilitiesOf(id, undefined)).toEqual({ armor: spec.armor, heal: spec.heal });
    });
  });

  it('差し替えに載っている敵は、その値で置き換える（省略した能力は持たない）', () => {
    expect(abilitiesOf('warden', withoutArmorAndHeal)).toEqual({ armor: undefined, heal: undefined });
    expect(abilitiesOf('mender', withoutArmorAndHeal)).toEqual({ armor: undefined, heal: undefined });
  });

  it('差し替えに載っていない敵は製品の定義のまま', () => {
    expect(abilitiesOf('grunt', withoutArmorAndHeal)).toEqual({ armor: undefined, heal: undefined });
    expect(abilitiesOf('warden', new Map([['mender', {}]]))).toEqual({ armor: 4, heal: undefined });
  });

  it('製品の表そのものは書き換えない（差し替えの後も getEnemySpec は元の値）', () => {
    abilitiesOf('warden', withoutArmorAndHeal);
    expect(getEnemySpec('warden').armor).toBe(4);
    expect(getEnemySpec('mender').heal).toEqual({ amount: 3, intervalTicks: 40, radius: 1.5 });
  });
});

describe('stepTick の敵の能力の差し替え', () => {
  it('省略したときは製品の装甲で軽減する（3引数の呼び出しと同じ）', () => {
    const three = stepTick(wardenUnderFire(), [], PLAINS_MAP);
    const four = stepTick(wardenUnderFire(), [], PLAINS_MAP, {});

    expect(four).toEqual(three);
    expect(four.enemies[0]?.hp).toBe(45);
  });

  it('盾衛の装甲を外すと、弓兵の4がそのまま通り、armor-hit を積まない', () => {
    const next = stepTick(wardenUnderFire(), [], PLAINS_MAP, { enemyAbilities: withoutArmorAndHeal });

    expect(next.enemies[0]?.hp).toBe(41);
    expect(next.events.some((e) => e.kind === 'armor-hit')).toBe(false);
    expect(next.events).toContainEqual(expect.objectContaining({ kind: 'shot', targetId: 1 }));
  });

  it('装甲の値を差し替えると、その値で軽減し armor-hit に載る', () => {
    const next = stepTick(wardenUnderFire(), [], PLAINS_MAP, {
      enemyAbilities: new Map([['warden', { armor: 1 }]]),
    });

    expect(next.enemies[0]?.hp).toBe(42);
    expect(next.events).toContainEqual({ kind: 'armor-hit', enemyId: 1, raw: 4, dealt: 3, armor: 1 });
  });

  it('癒し手の回復を外すと、回復の tick でも何も戻さない', () => {
    const base = stepTick(menderBesideWounded(), [], PLAINS_MAP);
    const next = stepTick(menderBesideWounded(), [], PLAINS_MAP, { enemyAbilities: withoutArmorAndHeal });

    // 差し替えなしでは回復が起きる（外したことが空虚でない）
    expect(base.events.some((e) => e.kind === 'enemy-healed')).toBe(true);
    expect(next.events.some((e) => e.kind === 'enemy-healed')).toBe(false);
    expect(next.enemies.find((e) => e.id === 2)?.hp).toBe(10);
  });

  it('回復の値を差し替えると、その値で戻す', () => {
    const next = stepTick(menderBesideWounded(), [], PLAINS_MAP, {
      enemyAbilities: new Map([['mender', { heal: { amount: 1, intervalTicks: HEAL.intervalTicks, radius: 1.5 } }]]),
    });

    expect(next.enemies.find((e) => e.id === 2)?.hp).toBe(11);
  });

  it('差し替えは敵の id・名前・HP など能力以外を変えない（id は製品のまま）', () => {
    const next = stepTick(wardenUnderFire(), [], PLAINS_MAP, { enemyAbilities: withoutArmorAndHeal });

    expect(next.enemies[0]?.enemyId).toBe('warden');
    expect(next.enemies[0]?.maxHp).toBe(45);
    expect(getEnemySpec('warden').name).toBe('盾衛');
  });
});

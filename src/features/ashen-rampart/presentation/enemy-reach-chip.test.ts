/**
 * 置いた札が「敵の射程内」か（画面の寸法の設計書 §3.5.1 の A の一部）
 *
 * 座標を作って確かめる（罠・燠火は経路にしか置けないので、統合の検査では空虚になる）。
 */
import type { CellPos } from '../domain/board/stage-map';
import { buildPlates, type PlateModel } from './board-plates';
import { createCombatState, type CombatState } from '../domain/combat/combat-state';
import { getCardDefinition } from '../domain/cards/card-pool';
import { isPlateInEnemyReach } from './enemy-reach-chip';

const inside: CellPos = { x: 0, y: 1 };
const outside: CellPos = { x: 5, y: 5 };
const reachCells: readonly CellPos[] = [inside, { x: 1, y: 1 }];

const emptyState = (): CombatState => createCombatState({ drawPile: [], hand: [], graveyard: [] }, []);

/** buildPlates で1つだけ台座を作る（実際の生成関数と同じ形にする） */
const onlyPlate = (placed: Partial<Pick<CombatState, 'units' | 'traps' | 'reactors' | 'embers'>>): PlateModel => {
  const plates = buildPlates({ ...emptyState(), ...placed });
  expect(plates).toHaveLength(1);
  return plates[0]!;
};

const unitAt = (cardId: string, pos: CellPos): PlateModel => {
  const hp = getCardDefinition(cardId).tower!.hp;
  return onlyPlate({ units: [{ cardId, pos, hp, maxHp: hp, cooldownLeft: 0 }] });
};

describe('isPlateInEnemyReach', () => {
  it('守り手のセルが reachCells に入れば true', () => {
    expect(isPlateInEnemyReach(unitAt('ballista', inside), reachCells)).toBe(true);
    expect(isPlateInEnemyReach(unitAt('stone-wall', inside), reachCells)).toBe(true);
  });

  it('守り手のセルが reachCells に入らなければ false', () => {
    expect(isPlateInEnemyReach(unitAt('ballista', outside), reachCells)).toBe(false);
  });

  it('魔力炉は同じ座標でも false（射程攻撃を受けない）', () => {
    const reactor = onlyPlate({ reactors: [{ cardId: 'reactor', pos: inside, ticksToMana: 10 }] });
    expect(reactor.cardId).toBe('reactor');
    expect(isPlateInEnemyReach(reactor, reachCells)).toBe(false);
  });

  it('罠・燠火は同じ座標でも false', () => {
    const trap = onlyPlate({ traps: [{ cardId: 'spike-trap', pos: inside, usesLeft: 1, hitEnemyIds: [] }] });
    const ember = onlyPlate({ embers: [{ cardId: 'ember-blast', pos: inside, cooldownLeft: 0 }] });
    expect(trap.cardId).toBe('spike-trap');
    expect(ember.cardId).toBe('ember-blast');
    expect(isPlateInEnemyReach(trap, reachCells)).toBe(false);
    expect(isPlateInEnemyReach(ember, reachCells)).toBe(false);
  });
});

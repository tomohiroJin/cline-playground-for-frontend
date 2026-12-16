/**
 * 城の基本収入（反復8）
 *
 * 城は BASE_MANA_INTERVAL_TICKS ごとにマナを1生む。魔力炉はその上乗せ。
 * 基本収入が無いと魔力炉の少ない速攻の構築が安い札すら払えず成立しなかった（較正の探索）。
 */
import { PLAINS_MAP } from '../board/stage-map';
import { createDeck } from '../cards/deck';
import { BASE_MANA_INTERVAL_TICKS, createCombatState, MANA_INITIAL, type CombatState } from './combat-state';
import { stepTick } from './step-tick';
import type { WaveDefinition } from './waves';

const noWave: WaveDefinition[] = [{ startTick: 99999, entries: [] }];

const initial = (): CombatState => createCombatState(createDeck(['reactor'], () => 0), noWave);

const advance = (state: CombatState, ticks: number): CombatState => {
  let s = state;
  for (let i = 0; i < ticks; i++) s = stepTick(s, [], PLAINS_MAP);
  return s;
};

describe('城の基本収入', () => {
  it('基本収入の間隔は60 tick', () => {
    expect(BASE_MANA_INTERVAL_TICKS).toBe(60);
  });

  it('魔力炉も敵もなくても、59 tick まではマナは初期値のまま', () => {
    expect(advance(initial(), 59).mana).toBe(MANA_INITIAL);
  });

  it('60 tick 目で1、120 tick 目でさらに1増える', () => {
    expect(advance(initial(), 60).mana).toBe(MANA_INITIAL + 1);
    expect(advance(initial(), 120).mana).toBe(MANA_INITIAL + 2);
  });

  it('60 tick 目に mana イベントが1件出る（59 tick 目には出ない）', () => {
    const before = advance(initial(), 59);
    expect(before.events.filter((e) => e.kind === 'mana')).toHaveLength(0);
    const at60 = stepTick(before, [], PLAINS_MAP);
    expect(at60.events.filter((e) => e.kind === 'mana')).toEqual([{ kind: 'mana', amount: 1 }]);
  });

  it('魔力炉が同じ tick に産出すると、増分は基本収入と合わせて2', () => {
    // 次の tick（60 tick 目）に魔力炉が産出する状態にする
    const base = advance(initial(), 59);
    const withReactor: CombatState = {
      ...base,
      reactors: [{ cardId: 'reactor', pos: { x: 0, y: 0 }, ticksToMana: 1 }],
    };
    const next = stepTick(withReactor, [], PLAINS_MAP);
    expect(next.mana - withReactor.mana).toBe(2);
    expect(next.events.filter((e) => e.kind === 'mana')).toHaveLength(2);
  });
});

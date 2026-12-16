/**
 * 貯める打ち手 rampStrategy（反復8 Task 4・設計書 §6.1）
 */
import { PLAINS_MAP } from '../board/stage-map';
import { createDeck } from '../cards/deck';
import { createCombatState, type ActiveEnemy, type CombatState } from './combat-state';
import { goalFor } from './enemy-position';
import {
  DANGER_DISTANCE_CELLS,
  HEAVY_CARD_MIN_COST,
  greedyStrategy,
  rampStrategy,
} from './run-simulation';

const enemyAt = (remaining: number, alive = true): ActiveEnemy => {
  const base: ActiveEnemy = {
    id: 1,
    enemyId: 'grunt',
    hp: 10,
    maxHp: 10,
    progress: 0,
    spawnTick: 0,
    laneIndex: 0,
    alive,
    leaked: !alive,
    groundedUntilTick: 0,
  };
  return { ...base, progress: goalFor(PLAINS_MAP, base) - remaining };
};

const stateWith = (
  hand: string[],
  mana: number,
  opts: { enemies?: ActiveEnemy[]; placeCooldown?: number } = {}
): CombatState => ({
  ...createCombatState(createDeck([], () => 0), []),
  mana,
  placeCooldown: opts.placeCooldown ?? 0,
  enemies: opts.enemies ?? [],
  deck: { hand, drawPile: [], graveyard: [] },
});

const plays = (actions: ReturnType<typeof rampStrategy>) =>
  actions.filter((a) => a.kind === 'play-card');

describe('rampStrategy', () => {
  it('定数は設計書の値', () => {
    expect(HEAVY_CARD_MIN_COST).toBe(6);
    expect(DANGER_DISTANCE_CELLS).toBe(3);
  });

  it('魔力炉が手札にあり間合いが空いていれば最優先で置く', () => {
    const state = stateWith(['arrow-tower', 'reactor'], 5);
    const actions = rampStrategy(state, PLAINS_MAP);
    expect(plays(actions)).toEqual([expect.objectContaining({ kind: 'play-card', handIndex: 1 })]);
  });

  it('重い札を払えず危険でないときは何も出さない', () => {
    const state = stateWith(['arrow-tower', 'siege-bow'], 3, { enemies: [enemyAt(20)] });
    expect(plays(rampStrategy(state, PLAINS_MAP))).toEqual([]);
  });

  it('重い札を払えるならそれを置く', () => {
    const state = stateWith(['arrow-tower', 'siege-bow'], 6);
    expect(plays(rampStrategy(state, PLAINS_MAP))).toEqual([
      expect.objectContaining({ kind: 'play-card', handIndex: 1 }),
    ]);
  });

  it('危険なら払える最も安い攻撃札を出す', () => {
    const state = stateWith(['stone-wall', 'ballista', 'arrow-tower'], 3, {
      enemies: [enemyAt(2)],
    });
    expect(plays(rampStrategy(state, PLAINS_MAP))).toEqual([
      expect.objectContaining({ kind: 'play-card', handIndex: 2 }),
    ]);
    // greedy なら先頭の石壁を出す（区別できる）
    expect(plays(greedyStrategy(state, PLAINS_MAP))).toEqual([
      expect.objectContaining({ handIndex: 0 }),
    ]);
  });

  it('倒した敵・漏れた敵は危険に数えない', () => {
    const state = stateWith(['arrow-tower', 'siege-bow'], 3, {
      enemies: [enemyAt(0, false)],
    });
    expect(plays(rampStrategy(state, PLAINS_MAP))).toEqual([]);
  });

  it('重い札を待っていて手札が上限なら、最も安い普通の札を捨てる', () => {
    const state = stateWith(['siege-bow', 'reactor', 'arrow-tower', 'ballista', 'stone-wall'], 0, {
      placeCooldown: 30,
    });
    const actions = rampStrategy(state, PLAINS_MAP);
    expect(plays(actions)).toEqual([]);
    expect(actions).toContainEqual({ kind: 'discard', handIndex: 2 });
  });

  it('重い札が無ければ greedyStrategy と同じ', () => {
    const state = stateWith(['stone-wall', 'ballista', 'arrow-tower'], 3);
    expect(rampStrategy(state, PLAINS_MAP)).toEqual(greedyStrategy(state, PLAINS_MAP));
  });
});

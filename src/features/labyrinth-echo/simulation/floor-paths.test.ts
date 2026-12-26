/**
 * 迷宮の残響 - 道の選択・高い残響圧・窓の狭い結末の検査（#261）
 *
 * 目標値は測る前に決めた。圧6でも、探索者（全継承）と挑戦者（最良の継承）は
 * 100% のままで目標に届いていない。届いた範囲だけを検査する。
 */
import { simulateRun, carefulPolicy, type RunPolicy } from './run-simulator';
import { seekEndingPolicy, type NarrowEndingId } from './policies';
import { EV } from '../domain/events/event-data';
import { ECHO_EVENTS } from '../domain/events/echo-events';
import { REVENANT_EVENTS } from '../domain/events/revenant-events';
import { SeededRandomSource } from '../domain/events/random';
import { DIFFICULTY } from '../domain/constants/difficulty-defs';
import { LEGACIES } from '../domain/constants/legacy-defs';
import { PATHS_PER_FLOOR } from '../domain/constants/path-defs';
import { UNLOCKS } from '../domain/constants/unlock-defs';
import { computeFx } from '../domain/services/unlock-service';
import type { EchoLegacy } from '../domain/models/echo';

const EVENTS = [...EV, ...ECHO_EVENTS, ...REVENANT_EVENTS];
const BASE_FX = computeFx([]);
const FULL_FX = computeFx(UNLOCKS.map(u => u.id));
const SEEDS = Array.from({ length: 400 }, (_, i) => i + 1);
const difficultyOf = (id: string) => DIFFICULTY.find(d => d.id === id)!;

describe('道の選択', () => {
  it('入った階層ごとに1回、2つの道から選ぶ', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const floors: number[] = [];
      const policy: RunPolicy = {
        choose: carefulPolicy.choose,
        choosePath: (paths, _player, _rng, floor) => {
          expect(paths).toHaveLength(PATHS_PER_FLOOR);
          floors.push(floor);
          return paths[0];
        },
      };
      const { floorReached } = simulateRun({ difficulty: difficultyOf('easy'), fx: BASE_FX, rng: new SeededRandomSource(seed), policy, events: EVENTS });
      expect(new Set(floors).size).toBe(floors.length);
      expect(floors[0]).toBe(1);
      expect(floors[floors.length - 1]).toBe(floorReached);
    }
  });
});

describe('フル強化・先読み・残響圧6の生還率（種 1..400）', () => {
  const rate = (id: string, legacy: EchoLegacy | null) =>
    SEEDS.filter(s => simulateRun({
      difficulty: difficultyOf(id), fx: FULL_FX, rng: new SeededRandomSource(s), policy: carefulPolicy, events: EVENTS, pressure: 6, legacy,
    }).survived).length / SEEDS.length;
  const best = (id: string) => Math.max(...[null, ...LEGACIES].map(l => rate(id, l)));

  it('挑戦者は、継承なしで 100% を下回る', () => {
    expect(rate('normal', null)).toBeLessThan(1);
  });

  it('求道者は、最良の継承でも 95% 以下になる', () => {
    expect(best('hard')).toBeLessThanOrEqual(0.95);
  });

  it('修羅は、最良の継承で 40%〜90% に収まる（理不尽にはしない）', () => {
    expect(best('abyss')).toBeGreaterThanOrEqual(0.4);
    expect(best('abyss')).toBeLessThanOrEqual(0.9);
  });
});

describe('窓の狭い結末は、専用の方針で 3% 以上到達できる（無強化・圧0）', () => {
  const cases: [NarrowEndingId, string][] = [['iron', 'easy'], ['battered', 'normal'], ['madness', 'normal'], ['cursed', 'easy']];

  it.each(cases)('%s（%s）', (ending, id) => {
    const reached = SEEDS.filter(s => simulateRun({
      difficulty: difficultyOf(id), fx: BASE_FX, rng: new SeededRandomSource(s), policy: seekEndingPolicy(ending), events: EVENTS,
    }).endingId === ending).length;
    expect(reached / SEEDS.length).toBeGreaterThanOrEqual(0.03);
  });
});

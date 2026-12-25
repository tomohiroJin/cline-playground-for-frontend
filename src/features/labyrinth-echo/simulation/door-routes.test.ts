/**
 * 迷宮の残響 - 最後の扉の3ルート（知恵・勇気・慈悲）の検査
 *
 * 目標値は測る前に決めた（#260）。
 */
import { simulateRun, balancedPolicy } from './run-simulator';
import { EV } from '../domain/events/event-data';
import { ECHO_EVENTS } from '../domain/events/echo-events';
import { REVENANT_EVENTS } from '../domain/events/revenant-events';
import type { GameEvent } from '../domain/events/event-utils';
import { evalCondCompat } from '../domain/events/condition';
import { SeededRandomSource } from '../domain/events/random';
import { CFG } from '../domain/constants/config';
import { DIFFICULTY } from '../domain/constants/difficulty-defs';
import { computeFx, createNewPlayer } from '../domain/services/unlock-service';

const EVENTS: GameEvent[] = [...EV, ...ECHO_EVENTS, ...REVENANT_EVENTS];
const BASE_FX = computeFx([]);
const door = EVENTS.find(e => e.id === CFG.BOSS_EVENT_ID)!;
const conditions = door.ch.map(c => c.o.find(o => o.fl === 'escape')!.c);
const [WISDOM, COURAGE, MERCY] = conditions;

/** 階層ごとに、条件なしで得られる情報値の大きい順に EVENTS_PER_FLOOR 件を足した上限 */
const attainableInfo = Array.from({ length: CFG.MAX_FLOOR }, (_, i) => i + 1).reduce((sum, floor) => {
  const gains = EVENTS.filter(e => e.tp !== 'echo' && e.tp !== 'revenant')
    .filter(e => e.fl.length === 1 && e.fl[0] === floor && !e.chainOnly && !e.metaCond)
    .map(e => Math.max(0, ...e.ch.flatMap(c => c.o.filter(o => o.c === 'default').map(o => o.inf ?? 0))))
    .sort((a, b) => b - a);
  return sum + gains.slice(0, CFG.EVENTS_PER_FLOOR).reduce((a, b) => a + b, 0);
}, CFG.BASE_INF);

describe('最後の扉: 無強化で3ルートに届く（静的な検査）', () => {
  it.each(DIFFICULTY.map(d => [d.name, d] as const))('%s: 体力・精神を保てば勇気と慈悲が開き、情報を集めれば知恵が開く', (_name, diff) => {
    const start = createNewPlayer(diff, BASE_FX);
    expect(evalCondCompat(COURAGE, start, BASE_FX)).toBe(true);
    expect(evalCondCompat(MERCY, start, BASE_FX)).toBe(true);
    expect(evalCondCompat(WISDOM, { ...start, inf: attainableInfo }, BASE_FX)).toBe(true);
  });

  it.each(DIFFICULTY.map(d => [d.name, d] as const))('%s: 体力も精神も半分まで減ると、勇気と慈悲は開かない', (_name, diff) => {
    const start = createNewPlayer(diff, BASE_FX);
    const worn = { ...start, hp: Math.floor(start.maxHp / 2), mn: Math.floor(start.maxMn / 2) };
    expect(evalCondCompat(COURAGE, worn, BASE_FX)).toBe(false);
    expect(evalCondCompat(MERCY, worn, BASE_FX)).toBe(false);
  });
});

describe('最後の扉: 3ルートの脱出比率（種 1..400・均等ポリシー・無強化・圧0）', () => {
  const tally = DIFFICULTY.map(difficulty => {
    const counts = [0, 0, 0];
    for (let s = 1; s <= 400; s++) {
      const { exit } = simulateRun({ difficulty, fx: BASE_FX, rng: new SeededRandomSource(s), policy: balancedPolicy, events: EVENTS });
      if (exit?.eventId === CFG.BOSS_EVENT_ID) counts[exit.choiceIdx]++;
    }
    return { id: difficulty.id, counts, total: counts.reduce((a, b) => a + b, 0) };
  });

  it('4難易度の合計で、どのルートも 15%〜60% に入る', () => {
    const total = tally.reduce((sum, t) => sum + t.total, 0);
    const shares = [0, 1, 2].map(i => tally.reduce((sum, t) => sum + t.counts[i], 0) / total);
    for (const share of shares) {
      expect(share).toBeGreaterThanOrEqual(0.15);
      expect(share).toBeLessThanOrEqual(0.6);
    }
  });

  it('扉からの脱出が30件以上ある難易度では、どのルートも 70% を超えない', () => {
    const measurable = tally.filter(t => t.total >= 30);
    expect(measurable.map(t => t.id)).toEqual(expect.arrayContaining(['easy', 'normal', 'hard']));
    for (const t of measurable) expect(Math.max(...t.counts) / t.total).toBeLessThanOrEqual(0.7);
  });
});

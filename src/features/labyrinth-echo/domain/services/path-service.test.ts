import { enterPath, offerPaths } from './path-service';
import { PATHS, PATHS_PER_FLOOR } from '../constants/path-defs';
import { createMetaState } from '../models/meta-state';
import { SeededRandomSource } from '../events/random';
import { EV } from '../events/event-data';
import { createTestEvent, createTestPlayer } from '../../__tests__/helpers/factories';
import type { GameEvent } from '../events/event-utils';

const meta = createMetaState();
const offer = (events: readonly GameEvent[], floor: number, seed: number) =>
  offerPaths({ events, floor, usedIds: [], meta, rng: new SeededRandomSource(seed) });

describe('offerPaths', () => {
  it.each([1, 2, 3, 4, 5])('第%i層では、種を変えても必ず2つの道を示す', floor => {
    for (let seed = 1; seed <= 50; seed++) {
      expect(offer(EV as GameEvent[], floor, seed)).toHaveLength(PATHS_PER_FLOOR);
    }
  });

  it('種によって示す道が変わり、4種類すべてが出る', () => {
    const seen = new Set(Array.from({ length: 50 }, (_, i) => offer(EV as GameEvent[], 1, (i + 1) * 7919)).flat().map(p => p.id));
    expect(seen).toEqual(new Set(PATHS.map(p => p.id)));
  });

  it('出せるイベントが無い道は示さない', () => {
    const events = [createTestEvent({ id: 'a', fl: [1], tp: 'trap' }), createTestEvent({ id: 'b', fl: [2], tp: 'rest' })];
    expect(offer(events, 1, 1).map(p => p.id)).toEqual(['trap']);
  });

  it('残響だけが残っていても、探索の道を示す', () => {
    const events = [createTestEvent({ id: 'a', fl: [1], tp: 'echo' })];
    expect(offer(events, 1, 1).map(p => p.id)).toEqual(['exploration']);
  });
});

describe('enterPath', () => {
  const path = (id: string) => PATHS.find(p => p.id === id)!;

  it('罠の道では情報値を得る', () => {
    const player = createTestPlayer({ inf: 5 });
    expect(enterPath(player, path('trap')).inf).toBe(5 + path('trap').infoGain);
    expect(path('trap').infoGain).toBeGreaterThan(0);
  });

  it('安息の道では精神を失うが、道に入っただけで倒れることはない', () => {
    const cost = path('rest').mnCost;
    expect(cost).toBeGreaterThan(0);
    expect(enterPath(createTestPlayer({ mn: 20, maxMn: 30 }), path('rest')).mn).toBe(20 - cost);
    expect(enterPath(createTestPlayer({ mn: 2, maxMn: 30 }), path('rest')).mn).toBe(1);
  });
});

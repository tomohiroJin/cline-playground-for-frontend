import { getDailyStageModifier, rngFor } from './daily-rng';
import { MODS } from './game-config';
import { rand } from '../infrastructure/random';
import type { RngApi } from './rng';

const DAYS = Array.from({ length: 365 }, (_, i) =>
  new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
);
const fallback: RngApi = { ...rand, random: () => 0 };

describe('getDailyStageModifier', () => {
  it('ST1 には修飾が付かない', () => {
    expect(DAYS.every(day => getDailyStageModifier(day, 0) === null)).toBe(true);
  });

  it.each([1, 2, 3, 4, 5])('ステージ index %i では、1年でおよそ6割の日に、全種類の修飾が出る', (stage) => {
    const mods = DAYS.map(day => getDailyStageModifier(day, stage)).filter(mod => mod !== null);

    expect(mods.length / DAYS.length).toBeGreaterThan(0.5);
    expect(mods.length / DAYS.length).toBeLessThan(0.7);
    expect(new Set(mods.map(mod => mod.id)).size).toBe(MODS.length);
  });
});

describe('rngFor', () => {
  const draw = (rng: RngApi) => [rng.random(), rng.random(), rng.random()];

  it('デイリーでは、日付と用途が同じなら同じ列、どちらかが違えば別の列になる', () => {
    const base = draw(rngFor({ dailyId: '2026-12-01' }, fallback, 'stage:1'));

    expect(draw(rngFor({ dailyId: '2026-12-01' }, fallback, 'stage:1'))).toEqual(base);
    expect(draw(rngFor({ dailyId: '2026-12-01' }, fallback, 'stage:2'))).not.toEqual(base);
    expect(draw(rngFor({ dailyId: '2026-12-02' }, fallback, 'stage:1'))).not.toEqual(base);
  });

  it('デイリー以外では、渡された乱数をそのまま使う', () => {
    expect(rngFor({}, fallback, 'stage:1')).toBe(fallback);
  });
});

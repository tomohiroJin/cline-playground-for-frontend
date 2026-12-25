import {
  calcCycleTiming,
  isFakeRevealed,
  pickFakeSign,
} from './cycle-helpers';
import type { RuntimeStageConfig } from './types';
import type { RngApi } from './rng';
import { SeededRand } from './seeded-random';

// テスト用 RNG
function createMockRng(overrides: Partial<RngApi> = {}): RngApi {
  return {
    int: () => 0,
    pick: <T,>(a: readonly T[]) => a[0],
    chance: () => true,
    shuffle: <T,>(a: readonly T[]) => [...a],
    random: () => 0.5,
    ...overrides,
  };
}

describe('calcCycleTiming', () => {
  it('基本のタイミングを計算する', () => {
    // Arrange
    const cfg: RuntimeStageConfig = { cy: 8, spd: 2600, si: 1, fk: false };
    const wm = 0;
    const speedMod = 0;
    const slowMod = 0;
    const cycle = 1;

    // Act
    const { totalDur, step } = calcCycleTiming({ cfg, wm, speedMod, slowMod, cycle });

    // Assert
    expect(totalDur).toBe(2600); // spd * 1
    expect(step).toBeCloseTo(2600 / 9.8); // ROWS(8) + 1.8
  });

  it('速度修飾が適用される', () => {
    const cfg: RuntimeStageConfig = { cy: 8, spd: 2000, si: 1, fk: false };

    const { totalDur } = calcCycleTiming({ cfg, wm: 0.5, speedMod: 0, slowMod: 0, cycle: 1 });

    // spd * (1 + 0.5) = 2000 * 1.5 = 3000
    expect(totalDur).toBe(3000);
  });

  it('スローモードが適用される', () => {
    const cfg: RuntimeStageConfig = { cy: 8, spd: 2000, si: 1, fk: false };

    const { totalDur } = calcCycleTiming({ cfg, wm: 0, speedMod: 0, slowMod: 0.15, cycle: 1 });

    // spd * 1 * 1.15 = 2300
    expect(totalDur).toBe(2300);
  });

  it('_calm モードで終盤は加速する', () => {
    const cfg: RuntimeStageConfig = { cy: 10, spd: 2000, si: 1, fk: false, _calm: true };

    // cycle 8 > 10 * 0.7 = 7 → 加速適用
    const { totalDur } = calcCycleTiming({ cfg, wm: 0, speedMod: 0, slowMod: 0, cycle: 8 });

    // spd * 1 * 1 * 0.7 = 1400
    expect(totalDur).toBe(1400);
  });

  it('_calm モードで前半は通常速度', () => {
    const cfg: RuntimeStageConfig = { cy: 10, spd: 2000, si: 1, fk: false, _calm: true };

    // cycle 3 <= 10 * 0.7 = 7 → 通常
    const { totalDur } = calcCycleTiming({ cfg, wm: 0, speedMod: 0, slowMod: 0, cycle: 3 });

    expect(totalDur).toBe(2000);
  });
});

describe('pickFakeSign', () => {
  const cfg: RuntimeStageConfig = { cy: 8, spd: 2000, si: 1, fk: true };

  it('フェイクの無いステージでは出さない', () => {
    expect(pickFakeSign({ ...cfg, fk: false }, [1], createMockRng())).toBeNull();
  });

  it('抽選に外れたら出さない', () => {
    expect(pickFakeSign(cfg, [1], createMockRng({ chance: () => false }))).toBeNull();
  });

  it('落ちてくる側は障害のレーン、消える側は安全なレーンに出す', () => {
    const rng = new SeededRand(1);
    const seen = new Set<boolean>();
    for (let i = 0; i < 200; i++) {
      const obstacles = i % 2 ? [2, 0] : [1];
      const sign = pickFakeSign(cfg, obstacles, rng);
      if (!sign) continue;
      seen.add(sign.falls);
      expect(obstacles.includes(sign.lane)).toBe(sign.falls);
    }
    expect(seen).toEqual(new Set([true, false]));
  });
});

describe('isFakeRevealed', () => {
  it.each([
    ['長い予告', 0, 4],
    ['中くらいの予告', 4, 6],
    ['短い予告', 6, 6],
    ['最も短い予告', 7, 6],
  ])('%s（%i 行目から）は %i 行目で正体が分かる', (_label, forecastRow, revealRow) => {
    expect(isFakeRevealed(revealRow - 1, forecastRow)).toBe(false);
    expect(isFakeRevealed(revealRow, forecastRow)).toBe(true);
  });
});

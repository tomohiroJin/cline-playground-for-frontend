import {
  PRESSURE_MAX, escalationFromPressure, applyPressureToDifficulty, maxSelectablePressure,
  dullUnlocks, rollDamageSwing, unlockRetention,
} from './pressure-service';
import { getLegacyById, mergeLegacyIntoFx } from './legacy-service';
import { computeFx } from './unlock-service';
import { SWING_FROM_PRESSURE, SWING_RANGE } from '../constants/escalation-defs';
import { DIFFICULTY } from '../constants/difficulty-defs';

const normal = DIFFICULTY.find(d => d.id === 'normal')!;

describe('pressure-service', () => {
  it('PRESSURE_MAX は 6', () => {
    expect(PRESSURE_MAX).toBe(6);
  });

  it('圧0は escalation 全項目0', () => {
    expect(escalationFromPressure(0)).toEqual({ hpMod: 0, mnMod: 0, drainMod: 0, dmgMult: 0 });
  });

  it('圧6の escalation は設計値', () => {
    expect(escalationFromPressure(6)).toEqual({ hpMod: -6, mnMod: -6, drainMod: -2, dmgMult: 0.30 });
  });

  it('escalation は圧で単調に厳しくなる', () => {
    for (let p = 1; p <= PRESSURE_MAX; p++) {
      const cur = escalationFromPressure(p);
      const prev = escalationFromPressure(p - 1);
      expect(cur.hpMod).toBeLessThanOrEqual(prev.hpMod);
      expect(cur.drainMod).toBeLessThanOrEqual(prev.drainMod);
      expect(cur.dmgMult).toBeGreaterThanOrEqual(prev.dmgMult);
    }
  });

  it('applyPressureToDifficulty(圧0) は diff を不変返し（回帰ガード）', () => {
    expect(applyPressureToDifficulty(normal, 0)).toEqual(normal);
  });

  it('applyPressureToDifficulty は modifiers のみ変え id/rewards は基底のまま', () => {
    const eff = applyPressureToDifficulty(normal, 6);
    expect(eff.id).toBe('normal');
    expect(eff.rewards).toEqual(normal.rewards);
    expect(eff.modifiers.dmgMult).toBeCloseTo(normal.modifiers.dmgMult + 0.30, 5);
    expect(eff.modifiers.drainMod).toBe(normal.modifiers.drainMod - 2);
    expect(eff.modifiers.hpMod).toBe(normal.modifiers.hpMod - 6);
  });

  it('maxSelectablePressure は echoDepth を 0..PRESSURE_MAX にクランプ', () => {
    expect(maxSelectablePressure(0)).toBe(0);
    expect(maxSelectablePressure(3)).toBe(3);
    expect(maxSelectablePressure(99)).toBe(6);
    expect(maxSelectablePressure(-1)).toBe(0);
  });
});

describe('高い残響圧での知見の鈍り', () => {
  const fx = computeFx(['u2', 'u6', 'u5', 'u7']); // HP+5・危機察知・回復+12%・精神ダメージ-8%

  it('圧3までは何も変わらない', () => {
    for (const p of [0, 1, 2, 3]) expect(dullUnlocks(fx, p)).toBe(fx);
  });

  it('圧4から数値の効果だけが弱まり、できることは残る', () => {
    const rate = unlockRetention(5);
    const dulled = dullUnlocks(fx, 5);
    expect(rate).toBeLessThan(1);
    expect(dulled.hpBonus).toBe(Math.round(5 * rate));
    expect(dulled.healMult).toBeCloseTo(1 + 0.12 * rate);
    expect(dulled.mnReduce).toBeCloseTo(1 - 0.08 * rate);
    expect(dulled.dangerSense).toBe(true);
  });

  it('「二度目の命」は圧6でだけ働かなくなり、継承で得た分は残る', () => {
    const revived = computeFx(['u21']);
    expect(dullUnlocks(revived, 5).secondLife).toBe(true);
    expect(dullUnlocks(revived, 6).secondLife).toBe(false);
    expect(mergeLegacyIntoFx(dullUnlocks(revived, 6), getLegacyById('lg_twins')).secondLife).toBe(true);
  });

  it('圧が上がるほど残る割合は減る', () => {
    const rates = [3, 4, 5, 6].map(unlockRetention);
    expect([...rates].sort((a, b) => b - a)).toEqual(rates);
    expect(new Set(rates).size).toBe(rates.length);
  });
});

describe('rollDamageSwing', () => {
  it('揺らがない圧では乱数を使わずに 1 を返す', () => {
    const random = jest.fn(() => 0.9);
    expect(rollDamageSwing(SWING_FROM_PRESSURE - 1, { random })).toBe(1);
    expect(random).not.toHaveBeenCalled();
  });

  it.each([[0, 1 - SWING_RANGE], [0.5, 1], [1, 1 + SWING_RANGE]])('乱数 %d のとき %d 倍になる', (value, expected) => {
    expect(rollDamageSwing(SWING_FROM_PRESSURE, { random: () => value })).toBeCloseTo(expected);
  });
});

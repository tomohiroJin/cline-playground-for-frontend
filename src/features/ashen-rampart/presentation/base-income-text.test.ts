/**
 * 城の基本収入の進み表示（base-income-text.ts）のテスト
 */
import { BASE_MANA_INTERVAL_TICKS } from '../domain/combat/combat-state';
import { baseIncomeTicksLeft, baseIncomeText } from './base-income-text';

describe('baseIncomeTicksLeft', () => {
  it('tick 0 では間隔いっぱい（stepTick は tick 60 で +1 する）', () => {
    expect(baseIncomeTicksLeft(0)).toBe(BASE_MANA_INTERVAL_TICKS);
  });

  it('収入の直後（tick が間隔の倍数）も間隔いっぱいに戻る', () => {
    expect(baseIncomeTicksLeft(BASE_MANA_INTERVAL_TICKS)).toBe(BASE_MANA_INTERVAL_TICKS);
  });

  it('次の収入の1tick前は 1', () => {
    expect(baseIncomeTicksLeft(BASE_MANA_INTERVAL_TICKS - 1)).toBe(1);
  });

  it('途中の tick では残りを返す', () => {
    expect(baseIncomeTicksLeft(25)).toBe(BASE_MANA_INTERVAL_TICKS - 25);
  });
});

describe('baseIncomeText', () => {
  it('次の +1 までの秒数（切り上げ）を出す', () => {
    expect(baseIncomeText(0)).toBe('城+1 6秒');
    expect(baseIncomeText(25)).toBe('城+1 4秒');
    expect(baseIncomeText(59)).toBe('城+1 1秒');
  });
});

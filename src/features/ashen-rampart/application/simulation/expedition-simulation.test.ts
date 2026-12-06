import {
  noAcquire, cheapestAcquire, randomAcquireOf, simulateExpedition, type AcquireStrategy,
} from './expedition-simulation';
import { greedyStrategy } from '../../domain/combat/run-simulation';
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import type { SeededRandomFactory } from '../ports/random-port';

const randomFactory: SeededRandomFactory = createSeededRandom;

/**
 * シード固定の無作為の獲得（既定の獲得戦略・反復7 段階3 で demandAwareAcquire から置き換えた）
 *
 * **実行のたびに新しく作る。** 乱数の状態を共有すると、同じ入力で2回回したときに
 * 2回目が別の乱数列を引き、決定性のテストが壊れる。
 */
const seededRandomAcquire = (seed: number): AcquireStrategy => {
  const rng = createSeededRandom(seed);
  return randomAcquireOf(() => rng.random());
};

describe('獲得戦略', () => {
  it('noAcquire は何も選ばない', () => {
    expect(noAcquire(['catapult', 'arrow-tower'], [])).toBeUndefined();
  });

  it('cheapestAcquire は最も安い札を選ぶ', () => {
    // 弓兵1 / 弩砲2 / 投石機5
    expect(cheapestAcquire(['catapult', 'ballista', 'arrow-tower'], [])).toBe('arrow-tower');
  });

  it('randomAcquireOf は提示の中から選ぶ', () => {
    const pick = randomAcquireOf(() => 0.99)(['a1', 'a2', 'a3'], []);
    expect(['a1', 'a2', 'a3']).toContain(pick);
  });

  it('randomAcquireOf は rng が 1 を返しても undefined を返さない（丸めのガード）', () => {
    // Task 8 のレビューで、同じ形の clamp がどのテストでも突かれていないことが
    // 判明したため、ここでは先に検査する。clamp が無いと添字が範囲外になり
    // undefined が返り、「取らない」と区別できなくなる。
    expect(randomAcquireOf(() => 1)(['a1', 'a2', 'a3'], [])).toBe('a3');
  });

  it('提示が空なら（候補が尽きていたら）どの戦略も undefined', () => {
    [cheapestAcquire, randomAcquireOf(() => 0.5)].forEach((strategy) => {
      expect(strategy([], [])).toBeUndefined();
    });
  });
});

describe('simulateExpedition', () => {
  const preset = PRESET_DECKS.swift.cards;

  it('遠征を最後まで回して結果を返す', () => {
    const result = simulateExpedition({ randomFactory, initialDeck: preset, seed: 1, strategy: greedyStrategy, acquire: seededRandomAcquire(1) });
    expect(['cleared', 'failed']).toContain(result.outcome);
    expect(result.stageOutcomes.length).toBeGreaterThan(0);
    expect(result.stagesCleared).toBeLessThanOrEqual(3);
  });

  it('踏破したら stagesCleared が 3 で reachedTier3 が true', () => {
    const result = simulateExpedition({ randomFactory, initialDeck: preset, seed: 1, strategy: greedyStrategy, acquire: seededRandomAcquire(1) });
    // 案A（else も検査する）を選ぶ。段階B・D でステージプールやバランスを変えると
    // このシードの決着が cleared から failed へ変わりうる。else を持たない if だけの
    // assertion は、その変化が起きた瞬間に「テストは緑のまま何も検査しない」状態に
    // 静かに堕ちる（レビュー指摘）。
    if (result.outcome === 'cleared') {
      expect(result.stagesCleared).toBe(3);
      expect(result.reachedTier3).toBe(true);
    } else {
      // 敗北なら踏破していないはず。
      expect(result.stagesCleared).toBeLessThan(3);
    }
  });

  it('同じ入力からは同じ結果（決定的）', () => {
    const argsOf = () => ({ initialDeck: preset, seed: 5, strategy: greedyStrategy, acquire: seededRandomAcquire(5), randomFactory });
    const a = simulateExpedition(argsOf());
    const b = simulateExpedition(argsOf());
    expect(a).toEqual(b);
  });

  it('noAcquire ではデッキが増えない', () => {
    const result = simulateExpedition({ randomFactory, initialDeck: preset, seed: 5, strategy: greedyStrategy, acquire: noAcquire });
    expect(result.acquired).toEqual([]);
  });

  it('無作為の獲得では、層2 に到達すれば1枚以上獲得している', () => {
    const result = simulateExpedition({ randomFactory, initialDeck: preset, seed: 5, strategy: greedyStrategy, acquire: seededRandomAcquire(5) });
    // 案A（else も検査する）を選ぶ。理由は上の「踏破したら...」と同じ。
    if (result.stagesCleared >= 1) {
      expect(result.acquired.length).toBeGreaterThanOrEqual(1);
    } else {
      // 1ステージも勝てなければ獲得の機会が無い。
      expect(result.acquired).toEqual([]);
    }
  });
});

import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { greedyStrategy } from '../../domain/combat/run-simulation';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { noAcquire, randomAcquireOf, type AcquireStrategy } from './expedition-simulation';
import { runCounterfactual } from './counterfactual';

const swift = PRESET_DECKS.swift?.cards ?? [];

/**
 * シード固定の無作為の獲得（反復7 段階3 で demandAwareAcquire から置き換えた）
 *
 * **実行のたびに新しく作る。** 乱数の状態を共有すると、同じ入力で2回回したときに
 * 2回目が別の乱数列を引き、決定性のテストが壊れる。
 */
const seededRandomAcquire = (seed: number): AcquireStrategy => {
  const rng = createSeededRandom(seed);
  return randomAcquireOf(() => rng.random());
};

/** シードごとの入力（獲得戦略をそのシードで作り直す） */
const inputOf = (seed: number) => ({
  initialDeck: swift,
  strategy: greedyStrategy,
  acquire: seededRandomAcquire(seed),
  randomFactory: createSeededRandom,
  seed,
});

// 要求軸を使う腕（worstDemandAcquire・axisWorstAcquire・costWorstAcquire）の検査は、
// 段階3 で腕ごと消したので消した（設計書 2026-12-06 §7.1）

describe('runCounterfactual（最後の獲得だけを差し替えた再生）', () => {
  it('クリーンな組では、差し替えた提示より前のステージが実ランと完全に一致する', () => {
    const clean = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
      .map((seed) => runCounterfactual(inputOf(seed)))
      .filter((p) => p.isClean && p.ablated);
    expect(clean.length).toBeGreaterThan(0);

    clean.forEach((pair) => {
      const ablated = pair.ablated;
      const cutIndex = pair.lastOfferIndex;
      if (!ablated || cutIndex === undefined) {
        throw new Error('isClean なら ablated と lastOfferIndex は存在する');
      }
      // **提示 i はステージ i の後に起きるので、影響を受けるのはステージ i+1 以降。**
      // ステージ 0..i は両腕で完全に同一でなければならない（前提 P1・P3・P4）。
      // 添字を固定で 0 と 1 に書くと、ステージ2 で敗北した遠征
      //（提示は1回だけ＝ステージ1 の後）で誤って落ちる。
      for (let j = 0; j <= cutIndex; j++) {
        expect(ablated.stageOutcomes[j]).toEqual(pair.actual.stageOutcomes[j]);
      }
      // 差し替えた提示の直後のステージは、少なくとも実行されていれば比較対象になる
      expect(cutIndex).toBeGreaterThanOrEqual(0);
    });
  });

  it('抜いた腕の獲得枚数は実ランより1枚少ない', () => {
    const pair = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
      .map((seed) => runCounterfactual(inputOf(seed)))
      .find((p) => p.isClean && p.ablated);
    if (!pair?.ablated) throw new Error('クリーンな組が1つも無い');
    expect(pair.ablated.acquired.length).toBe(pair.actual.acquired.length - 1);
  });

  it('既定の差し替え先は、最後の提示のうち実ランで取った札以外の先頭（段階3）', () => {
    const pairs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
      .map((seed) => runCounterfactual(inputOf(seed)))
      .filter((p) => p.lastTaken !== undefined);
    expect(pairs.length).toBeGreaterThan(0);

    pairs.forEach((pair) => {
      const expected = (pair.lastOffer ?? []).find((id) => id !== pair.lastTaken);
      expect(pair.swappedTo).toBe(expected);
    });
  });

  it('差し替え先の戦略を渡すと、それが選んだ札で取り直す', () => {
    const pair = runCounterfactual({
      ...inputOf(7),
      counterfactualAcquire: (offer) => offer[offer.length - 1],
    });
    const last = pair.lastOffer?.[pair.lastOffer.length - 1];
    expect(pair.swappedTo).toBe(last === pair.lastTaken ? undefined : last);
  });

  it('差し替えた札は最後の提示に含まれ、実ランで取った札とは異なる', () => {
    const pairs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
      .map((seed) => runCounterfactual(inputOf(seed)))
      .filter((p) => p.swapped !== undefined);
    expect(pairs.length).toBeGreaterThan(0);

    pairs.forEach((pair) => {
      expect(pair.lastOffer).toContain(pair.swappedTo);
      expect(pair.swappedTo).not.toBe(pair.lastTaken);
      // 差し替えた腕の獲得枚数は実ランと同じ（抜いたのではなく替えた）
      const swapped = pair.swapped;
      if (!swapped) throw new Error('filter 済みなので存在する');
      expect(swapped.acquired.length).toBe(pair.actual.acquired.length);
    });
  });

  it('一度も獲得しない戦略では ablated も swapped も undefined', () => {
    const pair = runCounterfactual({ ...inputOf(1), acquire: noAcquire });
    expect(pair.ablated).toBeUndefined();
    expect(pair.swapped).toBeUndefined();
    expect(pair.lastTaken).toBeUndefined();
    expect(pair.isClean).toBe(false);
  });

  it('同じ入力を2度実行すると完全に同じ結果になる（決定性）', () => {
    const a = runCounterfactual(inputOf(7));
    const b = runCounterfactual(inputOf(7));
    expect(b).toEqual(a);
  });

  // 「再生で提示が増える組は交絡として除外される」は counterfactual-confound.test.ts へ移した（台本を固定するため）
});

/**
 * バランスガードレール。
 *
 *   npx jest balance-guardrail                      // 軽量版（12 種）。CI でも毎回回る
 *   RUN_BALANCE_SIM=1 npx jest balance-guardrail    // 既定の 60 種。調整したときに回す
 *
 * 種は固定なので、同じコードなら何度回しても同じ結果になる。
 *
 * 面白さ検証の設計目標（(a) メタ進行二値支配の是正 / (b) パワーカーブ終盤交差）を
 * 本番 reducer 駆動シミュレータで定量検証し、目標バンドをハードアサーションで強制する。
 */
import { simulateRun, FULL_TREE, type EvoStrategy, type SimResult } from './run-simulator';
import { TOTEMS } from '../domain/constants/totem';
import type { TotemId } from '../domain/types/totem';

const TOTEM_IDS: readonly TotemId[] = TOTEMS.map(t => t.id);
const SEEDS = Number(process.env.SIM_SEEDS ?? (process.env.RUN_BALANCE_SIM === '1' ? 60 : 12));

const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

interface Condition { di: number; totemId: TotemId; tree?: Record<string, number>; evoStrategy?: EvoStrategy }
const cache = new Map<string, SimResult[]>();

/** ある条件で SEEDS 回シミュレートする（同じ条件は使い回す） */
function batch({ evoStrategy = 'greedy-atk', ...opts }: Condition): SimResult[] {
  const key = [opts.di, opts.totemId, opts.tree === FULL_TREE, evoStrategy].join();
  const found = cache.get(key);
  if (found) return found;
  const results = Array.from({ length: SEEDS }, (_, i) => simulateRun({ ...opts, evoStrategy, seed: i * 7919 + 13 }));
  cache.set(key, results);
  return results;
}

const winRate = (rs: SimResult[]): number => rs.filter(r => r.result === 'victory').length / rs.length;

/** トーテム平均勝率（既定は greedy-atk） */
function totemAvgWinRate(di: number, tree?: Record<string, number>, evoStrategy?: EvoStrategy): number {
  return mean(TOTEM_IDS.map(t => winRate(batch({ di, totemId: t, tree, evoStrategy }))));
}

/** あるトーテムの bc 開始時 実効ATK 平均（フル強化・di0） */
function curveAt(totemId: TotemId, bc: number): number {
  const rs = batch({ di: 0, totemId, tree: FULL_TREE });
  return mean(rs.flatMap(r => {
    const s = r.powerCurve.find(p => p.bc === bc);
    return s ? [s.effAtk] : [];
  }));
}

// 【2026-06-23 プレイテストアンカーへ転換】
// sim(greedy-atk) は「並プレイヤー」の下限であり、rit フォーカス×3＋狂血の低HPバーストを
// 狙うエキスパートの楽勝は再現しない（測定で無強化 di1=33% のまま）。よって本ガードレールは
// 「苦戦の体感」ではなく健全性のみを守る: 投資が報われ・必勝でなく・ツリーが効き・断崖がないこと。
// 苦戦/狂気リスク化の体感はユーザーのプレイテストで確定する。
describe('PRIMAL PATH バランスガードレール（下限サニティ）', () => {
  jest.setTimeout(900_000);

  it('(a) 投資が報われる: フル強化 di1 トーテム平均勝率が 0.55 超', () => {
    expect(totemAvgWinRate(1, FULL_TREE)).toBeGreaterThan(0.55);
  });

  it('(a) 必勝でなく到達不能でもない: フル強化 di3 トーテム平均勝率が [0.30, 0.85]', () => {
    const wr = totemAvgWinRate(3, FULL_TREE);
    expect(wr).toBeGreaterThanOrEqual(0.30);
    expect(wr).toBeLessThanOrEqual(0.85);
  });

  it('(a) メタ進行が効く: 無強化 di1 がフル強化 di1 より 0.30 以上低い', () => {
    const full = totemAvgWinRate(1, FULL_TREE);
    const none = totemAvgWinRate(1, undefined);
    expect(full - none).toBeGreaterThanOrEqual(0.30);
  });

  it('(a) 断崖なし: フル強化の隣接難易度(di1→di2→di3)の勝率低下が各 0.40 以下', () => {
    const w1 = totemAvgWinRate(1, FULL_TREE);
    const w2 = totemAvgWinRate(2, FULL_TREE);
    const w3 = totemAvgWinRate(3, FULL_TREE);
    expect(w1 - w2).toBeLessThanOrEqual(0.40);
    expect(w2 - w3).toBeLessThanOrEqual(0.40);
  });

  it('(c) ラン中の選択が効く: 無強化・原始で、方針ありが 0.50 超、ランダムより 0.25 以上高い', () => {
    const plan = totemAvgWinRate(0, undefined, 'plan');
    expect(plan).toBeGreaterThan(0.50);
    expect(plan - totemAvgWinRate(0, undefined, 'random')).toBeGreaterThanOrEqual(0.25);
  });

  it('(c) フル強化でも選択が要る: 氷河期・大災厄で、方針ありがランダムより 0.08 以上高い', () => {
    [1, 2].forEach(di => {
      const gap = totemAvgWinRate(di, FULL_TREE, 'plan') - totemAvgWinRate(di, FULL_TREE, 'random');
      expect(gap).toBeGreaterThanOrEqual(0.08);
    });
  });

  it('(b) 終盤交差: bc0/bc1 は blood>ember、bc2 は ember>blood', () => {
    const bloodBc0 = curveAt('blood', 0);
    const emberBc0 = curveAt('ember', 0);
    const bloodBc1 = curveAt('blood', 1);
    const emberBc1 = curveAt('ember', 1);
    const bloodBc2 = curveAt('blood', 2);
    const emberBc2 = curveAt('ember', 2);
    expect(bloodBc0).toBeGreaterThan(emberBc0);
    expect(bloodBc1).toBeGreaterThan(emberBc1);
    expect(emberBc2).toBeGreaterThan(bloodBc2);
  });
});

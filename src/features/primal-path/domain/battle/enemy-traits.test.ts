/**
 * 敵の個性と並びのテスト
 */
import type { EnemyTrait } from '../types/units';
import type { RunState } from '../types/game-state';
import { makeRun } from '../../__tests__/test-helpers';
import { createSeededRandom } from '../../../../tests/seeded-random';
import { BOSS, ENM, TRAITS } from '../constants/battle';
import { startBattle } from './battle-service';
import { foeAt, rollLineup, withLineup } from './enemy-traits';
import { tick } from './tick-phases';

/** 個性つきの敵と wTurn ターン戦った直後の状態 */
function fight(trait: EnemyTrait | undefined, over: Partial<RunState> = {}, wTurn = 1): RunState {
  const run = makeRun({
    hp: 500, mhp: 500, atk: 40, def: 10, wTurn: wTurn - 1,
    en: { n: '的', hp: 9999, mhp: 9999, atk: 40, def: 0, bone: 1, trait }, ...over,
  });
  return tick(run, false, () => 0.99).nextRun;
}
const ally = { n: '狩人', hp: 20, mhp: 20, atk: 10, t: 'tech' as const, a: 1 };

describe('敵の個性', () => {
  it('堅殻: 直接攻撃は6割しか通らないが、火傷はそのまま通る', () => {
    expect(fight('shell', { al: [ally] }).dmgDealt).toBe(24 + 6);
    expect(fight('shell', { burn: 1 }).dmgDealt).toBe(24 + 8);
  });

  it('耐火: 火傷が効かない', () => {
    expect(fight(undefined, { burn: 1 }).dmgDealt).toBe(40 + 8);
    expect(fight('fireproof', { burn: 1 }).dmgDealt).toBe(40);
  });

  it('連撃: DEF が2回効くので、DEF が低いと普通の敵より痛く、高いと軽い', () => {
    expect(fight(undefined, { def: 0 }).dmgTaken).toBe(40);
    expect(fight('flurry', { def: 0 }).dmgTaken).toBe(52);
    expect(fight(undefined, { def: 20 }).dmgTaken).toBe(20);
    expect(fight('flurry', { def: 20 }).dmgTaken).toBe(12);
  });

  it('俊敏: 部族長の最初の攻撃だけをかわす。仲間と火傷は当たる', () => {
    expect(fight('evasive', { al: [ally], burn: 1 }).dmgDealt).toBe(10 + 8);
    expect(fight('evasive', {}, 2).dmgDealt).toBe(40);
  });

  it('4種すべてに説明があり、どのバイオームにも個性の違う敵がいる', () => {
    Object.values(TRAITS).forEach(t => expect(t.desc).not.toBe(''));
    Object.values(ENM).forEach(foes => {
      expect(new Set(foes.map(f => f.trait)).size).toBeGreaterThanOrEqual(3);
    });
  });
});

describe('敵の並び', () => {
  const rng = createSeededRandom(1);
  const lineups = Array.from({ length: 200 }, () => rollLineup(rng));

  it('同じバイオームでも並びが変わる', () => {
    expect(new Set(lineups.map(l => JSON.stringify(l))).size).toBe(2 * 2 * 3);
  });

  it('4体が1回ずつ出て、弱い2体が先、精鋭は2体目以降に1体だけ', () => {
    lineups.forEach(l => {
      expect(l.slice(0, 2).map(s => s.foe).sort()).toEqual([0, 1]);
      expect(l.slice(2).map(s => s.foe).sort()).toEqual([2, 3]);
      expect(l.filter(s => s.elite)).toHaveLength(1);
      expect(l[0].elite).toBe(false);
    });
  });

  it('戦闘は予告どおりの敵で始まり、5戦目はボスになる', () => {
    const run = withLineup(makeRun({ cW: 0 }), () => 0.99);
    expect([1, 2, 3, 4, 5].map(w => foeAt(run, w).src.n)).toEqual(['イノシシ', '野ウサギ', '巨大ヘビ', 'オオカミ', 'サーベルタイガー']);
    const started = startBattle({ ...run, cW: 3 }, false).en;
    expect(started).toMatchObject({ n: 'オオカミ', elite: true, trait: 'flurry' });
    expect(startBattle({ ...run, cW: 4 }, false).en).toMatchObject({ n: BOSS.grassland.n, boss: true });
  });

  it('精鋭は体力1.5倍・攻撃1.2倍・骨2倍', () => {
    const at = (elite: boolean) => startBattle(makeRun({ cW: 1, lineup: [{ foe: 0, elite }, { foe: 1, elite }] }), false).en;
    const [normal, elite] = [at(false), at(true)];
    expect(elite?.mhp).toBe(Math.floor((normal?.mhp ?? 0) * 1.5));
    expect(elite?.atk).toBe(Math.floor((normal?.atk ?? 0) * 1.2));
    expect(elite?.bone).toBe((normal?.bone ?? 0) * 2);
  });
});

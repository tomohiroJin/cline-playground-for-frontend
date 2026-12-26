/**
 * 予兆（最終ボスが恐れるタグ）と、備えが足りないときの怒りのテスト
 */
import type { RunState } from '../types/game-state';
import type { Evolution, SynergyTag } from '../types/evolution';
import { makeRun, makeSave } from '../../__tests__/test-helpers';
import { DIFFS } from '../constants/difficulty';
import { startRunState } from '../progression/run-service';
import { omenRageDamage, omenStatus } from './omen-service';
import { tick } from './tick-phases';

const evo = (tag: SynergyTag): Evolution => ({ n: '', d: '', t: 'tech', r: 0, e: {}, tags: [tag] });
const evos = (tag: SynergyTag, count: number) => Array.from({ length: count }, () => evo(tag));
const OMEN = { need: 4, step: 0.05 };
const dd = { ...DIFFS[1], omen: OMEN };
const finalFight = (count: number, wTurn: number, over: Partial<RunState> = {}) => makeRun({
  hp: 200, mhp: 200, def: 50, cBT: 'final', wTurn, dd, omen: 'wild', evs: evos('wild', count),
  en: { n: 'ボス', hp: 9999, mhp: 9999, atk: 1, def: 0, bone: 1, boss: true, armor: 0 }, ...over,
});

describe('予兆', () => {
  it('氷河期と大災厄では、開始時に恐れるタグが1つ決まる', () => {
    [1, 2].forEach(di => {
      expect(DIFFS[di].omen).toBeDefined();
      expect(startRunState(di, makeSave(), () => 0).omen).toBe('fire');
      expect(startRunState(di, makeSave(), () => 0.999).omen).toBe('wild');
    });
  });

  it('原始には予兆が無く、乱数も余分に使わない', () => {
    const rng = jest.fn(() => 0.5);
    expect(startRunState(0, makeSave(), rng).omen).toBeUndefined();
    expect(rng).toHaveBeenCalledTimes(2); // バイオームの並べ替えの2回だけ
  });

  it('備えの数と不足を返す', () => {
    expect(omenStatus(finalFight(1, 0))).toEqual({ tag: 'wild', count: 1, need: 4, short: 3 });
    expect(omenStatus(finalFight(6, 0))).toEqual({ tag: 'wild', count: 6, need: 4, short: 0 });
  });

  it('予兆が無いラン・最終ボスのいないエンドレスでは undefined を返す', () => {
    expect(omenStatus(makeRun())).toBeUndefined();
    expect(omenStatus(finalFight(1, 0, { isEndless: true }))).toBeUndefined();
  });

  it('進化の回数に上限があるチャレンジでは、必要数を上限の半分までに下げる', () => {
    expect(omenStatus(finalFight(0, 0, { maxEvo: 5 }))?.need).toBe(2);
  });
});

describe('最終ボスの怒り', () => {
  it('不足が多いほど、長引くほど大きい（2ターン目から）', () => {
    expect([1, 2, 3].map(t => omenRageDamage(finalFight(3, t)))).toEqual([0, 10, 20]);
    expect([1, 2, 3].map(t => omenRageDamage(finalFight(2, t)))).toEqual([0, 20, 40]);
  });

  it('備えが足りていれば怒らない', () => {
    expect(omenRageDamage(finalFight(4, 9))).toBe(0);
  });

  it('雑魚やバイオームのボスは怒らない', () => {
    expect(omenRageDamage(finalFight(0, 9, { cBT: 'volcano' }))).toBe(0);
  });

  it('DEF で防ぎきっていても受け、盾の壁で半減する', () => {
    const taken = (r: RunState) => tick(r, true, () => 0.99).nextRun.dmgTaken;
    expect(taken(finalFight(2, 1))).toBe(1 + 20);
    const shield = { sid: 'sW' as const, rT: 2, fx: { t: 'shield' as const, dR: 0.5, dur: 2 } };
    expect(taken(finalFight(2, 1, { sk: { avl: [], cds: {}, bfs: [shield] } }))).toBe(1 + 10);
  });
});

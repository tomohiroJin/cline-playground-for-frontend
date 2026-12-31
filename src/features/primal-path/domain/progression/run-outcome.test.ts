/**
 * ランの結末（負けた理由・次の一手・新しく開いたもの）のテスト
 */
import { makeRun, makeSave } from '../../__tests__/test-helpers';
import { DIFFS } from '../constants/difficulty';
import type { Enemy } from '../types/units';
import { lastFoe, nextStep, runEnding, unlockedAt } from './run-outcome';

const foe = (over: Partial<Enemy> = {}): Enemy => ({ n: 'イノシシ', hp: 12, mhp: 28, atk: 5, def: 1, bone: 1, ...over });
const boss = foe({ n: '氷の神獣', hp: 1369, mhp: 1414, boss: true, armor: 45 });
/** 予兆のタグが1枚も無いまま、最終ボスに負けたラン */
const lostToFinalBoss = makeRun({ hp: 0, cBT: 'final', en: boss, dd: DIFFS[1], di: 1, omen: 'fire' });

describe('runEnding', () => {
  it.each([
    ['勝ち', makeRun(), true, 'victory'],
    ['降伏', makeRun({ surrendered: true }), false, 'surrender'],
    ['戦いで倒れた', makeRun({ hp: 0 }), false, 'defeat'],
    ['エンドレスを切り上げた', makeRun({ isEndless: true }), false, 'retire'],
    ['時間切れ', makeRun({ timeLimit: 600 }), false, 'timeup'],
  ] as const)('%s', (_name, run, won, expected) => {
    expect(runEnding(run, won)).toBe(expected);
  });
});

describe('lastFoe', () => {
  it('倒された相手の残り HP と装甲を返す', () => {
    expect(lastFoe(lostToFinalBoss, 'defeat')).toEqual({
      enemy: boss, armorMax: 1414, omenShort: 4,
    });
  });

  it('最終ボス以外では、予兆の不足を負けた理由にしない', () => {
    const run = { ...lostToFinalBoss, cBT: 'glacier' as const };
    expect(lastFoe(run, 'defeat')?.omenShort).toBe(0);
  });

  it('反射で相打ちになったときは、残り HP を0にする', () => {
    expect(lastFoe(makeRun({ hp: 0, en: foe({ hp: -3 }) }), 'defeat')?.enemy.hp).toBe(0);
  });

  it('戦闘の外で終わったときは、前に倒した敵を出さない', () => {
    expect(lastFoe(makeRun({ en: foe({ hp: 0 }) }), 'timeup')).toBeUndefined();
  });

  it('勝ったときと切り上げたときは返さない', () => {
    expect(lastFoe(makeRun({ en: foe() }), 'victory')).toBeUndefined();
    expect(lastFoe(makeRun({ en: foe() }), 'retire')).toBeUndefined();
  });
});

describe('nextStep', () => {
  const save = makeSave();

  it('予兆が足りずに最終ボスに負けたら、予兆を勧める', () => {
    expect(nextStep(lostToFinalBoss, 'defeat', save)).toEqual({ kind: 'omen', need: 4 });
  });

  it('個性のある敵に負けたら、その対策を勧める', () => {
    expect(nextStep(makeRun({ hp: 0, en: foe({ trait: 'flurry' }) }), 'defeat', save)).toEqual({ kind: 'trait', trait: 'flurry' });
  });

  it('ボスに負けたら、長く戦う備えを勧める', () => {
    expect(nextStep(makeRun({ hp: 0, en: boss }), 'defeat', save)).toEqual({ kind: 'boss' });
  });

  it('ほかの敵に負けたら、HP の残し方を勧める', () => {
    expect(nextStep(makeRun({ hp: 0, en: foe() }), 'defeat', save)).toEqual({ kind: 'hp' });
  });

  it('時間切れなら、速度を上げることを勧める', () => {
    expect(nextStep(makeRun({ timeLimit: 600 }), 'timeup', save)).toEqual({ kind: 'speed' });
  });

  it('勝ったら、挑めるのにまだクリアしていない難易度を勧める', () => {
    expect(nextStep(makeRun(), 'victory', makeSave({ clears: 1, best: { 0: 1 } }))).toEqual({ kind: 'difficulty', di: 1 });
  });

  it('挑める難易度をすべてクリアしていたら、別の始祖を勧める', () => {
    expect(nextStep(makeRun(), 'victory', makeSave({ clears: 2, best: { 0: 1, 1: 1 } }))).toEqual({ kind: 'totem' });
  });
});

describe('unlockedAt', () => {
  it('初クリアで氷河期と文明ツリーの上の段が開く', () => {
    const u = unlockedAt(1);
    expect(u.difficulties.map(d => d.n)).toEqual(['氷河期']);
    expect(u.totems).toEqual([]);
    expect(u.tiers).toEqual([4, 5]);
  });

  it('2回目のクリアで岩の祖が開く', () => {
    expect(unlockedAt(2).totems.map(t => t.nm)).toEqual(['岩の祖']);
  });

  it('何も開かない回もある', () => {
    expect(unlockedAt(4)).toEqual({ difficulties: [], totems: [], tiers: [] });
  });
});

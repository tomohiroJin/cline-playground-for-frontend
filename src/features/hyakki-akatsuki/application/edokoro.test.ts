import { initialToldOf, parseTold, pendingScenesOf, toldAfter, unlockedScenesOf } from './edokoro';
import { EDOKORO_SCENES } from '../domain/story';

const idsOf = (scenes: ReadonlyArray<{ readonly id: string }>): ReadonlyArray<string> => scenes.map(({ id }) => id);

describe('edokoro（絵所の場面を、いつ出すか）', () => {
  it('場面は、三・六・九・十二扇で1つずつ増える', () => {
    expect(EDOKORO_SCENES.map(({ from }) => from)).toEqual([3, 6, 9, 12]);
  });

  it.each([
    [0, 2, []],
    [0, 3, ['edokoro-3']],
    [3, 5, []],
    [3, 6, ['edokoro-6']],
    [0, 11, ['edokoro-3', 'edokoro-6', 'edokoro-9']],
    [9, 12, ['edokoro-12']],
    [12, 12, []],
  ])('%d 扇の場面まで読んでいて、屏風が %d 扇なら、まだ読んでいない場面は %j', (told, seenCount, expected) => {
    expect(idsOf(pendingScenesOf(told, seenCount))).toEqual(expected);
  });

  it('屏風から読めるのは、数の届いた場面', () => {
    expect(idsOf(unlockedScenesOf(2))).toEqual([]);
    expect(idsOf(unlockedScenesOf(8))).toEqual(['edokoro-3', 'edokoro-6']);
  });

  it('読んだ場面の数だけを進める。前の場面を読み返しても、戻らない', () => {
    expect(toldAfter(0, EDOKORO_SCENES[0])).toBe(3);
    expect(toldAfter(9, EDOKORO_SCENES[0])).toBe(9);
  });

  it.each([
    [0, 0],
    [2, 0],
    [3, 3],
    [7, 6],
    [12, 12],
  ])('印の無い保存データで、屏風が %d 扇の人は、%d 扇の場面までを済んだものとする（まとめて出さない）', (seenCount, told) => {
    expect(initialToldOf(seenCount)).toBe(told);
    expect(pendingScenesOf(told, seenCount)).toEqual([]);
  });

  it('保存してあった値を読む。場面の数でない値は、壊れた値として undefined を返す', () => {
    expect([0, 3, 6, 9, 12].map((told) => parseTold({ told }))).toEqual([0, 3, 6, 9, 12]);
    [null, 3, [], {}, { told: 4 }, { told: '3' }, { told: -3 }, { told: 15 }].forEach((value) => expect(parseTold(value)).toBeUndefined());
  });
});

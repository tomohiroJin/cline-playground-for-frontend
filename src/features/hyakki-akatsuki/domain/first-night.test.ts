import { LOOK_AHEAD_TURNS, approachOf, isLookAheadTime } from './first-night';
import { createInitialState } from './turn';
import { BOARD_BASE, FIXED_BOAR_HOUR, playSequence } from '../test-helpers';

describe('first-night（初めての夜の案内を、場面に合わせて選ぶ）', () => {
  it('寄れない鬼しかいないあいだは、うしろを待つ', () => {
    expect(approachOf(FIXED_BOAR_HOUR, createInitialState(FIXED_BOAR_HOUR))).toEqual({ kind: 'wait', yokai: 'oni' });
  });

  it('歌なしで寄れる妖怪が盤面に出たら、その妖怪の隣へ案内する', () => {
    // 2手目に傘が入ってくる
    expect(approachOf(FIXED_BOAR_HOUR, playSequence(FIXED_BOAR_HOUR, '↓'))).toEqual({ kind: 'wait', yokai: 'oni' });
    expect(approachOf(FIXED_BOAR_HOUR, playSequence(FIXED_BOAR_HOUR, '↓↓'))).toEqual({ kind: 'near', yokai: 'kasa' });
  });

  it('まだだれもいなければ、うしろを待つ。もう寄れるものが来ないなら、何も言わない', () => {
    const late = { ...FIXED_BOAR_HOUR, members: [{ yokai: 'kasa' as const, delay: 3 }] };
    const onlyOni = { ...BOARD_BASE, ...FIXED_BOAR_HOUR, members: [{ yokai: 'oni' as const, delay: 0 }] };

    expect(approachOf(late, createInitialState(late))).toEqual({ kind: 'wait', yokai: undefined });
    expect(approachOf(onlyOni, createInitialState(onlyOni))).toBeUndefined();
  });

  it('最初の1体を覚えた手から、数手のあいだだけ、3手先の見方を教える', () => {
    const turns = [[], ['kasa'], [], [], ['me'], []].map((sighted) => ({ sighted })) as Parameters<typeof isLookAheadTime>[0];

    expect(LOOK_AHEAD_TURNS).toBe(3);
    expect(turns.map((_, index) => isLookAheadTime(turns.slice(0, index + 1)))).toEqual([false, true, true, true, false, false]);
    expect(isLookAheadTime([])).toBe(false);
  });
});

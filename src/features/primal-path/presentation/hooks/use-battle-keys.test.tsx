/**
 * 戦闘中のキー操作のテスト
 */
import { fireEvent, renderHook } from '@testing-library/react';
import type { ASkillId } from '../../domain/types/skill';
import { A_SKILLS } from '../../domain/constants/skill';
import { useBattleKeys } from './use-battle-keys';

const ALL = A_SKILLS.map(s => s.id);

describe('useBattleKeys', () => {
  const dispatch = jest.fn();
  const onUseSkill = jest.fn();
  beforeEach(() => jest.clearAllMocks());

  const setup = (battleSpd: number, available: readonly ASkillId[] = ALL) =>
    renderHook(({ spd }) => useBattleKeys({ battleSpd: spd, available, onUseSkill, dispatch }), { initialProps: { spd: battleSpd } });
  const press = (key: string, init = {}) => fireEvent.keyDown(window, { key, ...init });
  const speeds = () => dispatch.mock.calls.map(([a]) => a.speed);

  it('1〜4 で4種のスキルを使う', () => {
    setup(750);
    ['1', '2', '3', '4'].forEach(k => press(k));
    expect(onUseSkill.mock.calls.map(([id]) => id)).toEqual(['fB', 'nH', 'bR', 'sW']);
  });

  it('解放していないスキルのキーは何もせず、ほかのスキルの番号も変わらない', () => {
    setup(750, ['bR']);
    press('1');
    expect(onUseSkill).not.toHaveBeenCalled();
    press('3');
    expect(onUseSkill).toHaveBeenCalledWith('bR');
  });

  it('←→ で速度を1段ずつ変え、両端では止まる', () => {
    const { rerender } = setup(750);
    press('ArrowRight');
    press('ArrowLeft');
    rerender({ spd: 100 });
    press('ArrowRight');
    rerender({ spd: 1500 });
    press('ArrowLeft');
    expect(speeds()).toEqual([400, 1500, 100, 1500]);
  });

  it('P で止め、もう一度押すと元の速度に戻る', () => {
    const { rerender } = setup(200);
    press('p');
    rerender({ spd: 0 });
    press('P');
    expect(speeds()).toEqual([0, 200]);
  });

  it('押しっぱなし・修飾キーつき・つまみの操作中は反応しない', () => {
    setup(750);
    press('1', { repeat: true });
    press('p', { ctrlKey: true });
    const input = document.body.appendChild(document.createElement('input'));
    fireEvent.keyDown(input, { key: 'ArrowRight' });
    input.remove();
    expect(onUseSkill).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('画面を離れたら反応しない', () => {
    setup(750).unmount();
    press('1');
    expect(onUseSkill).not.toHaveBeenCalled();
  });
});

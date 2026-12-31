import type { TouchKeys } from '../../domain/types';
import { readInput } from './read-input';

const NO_TOUCH: TouchKeys = { left: false, right: false, accel: false, jump: false };

describe('readInput', () => {
  it('キーと画面のボタンのどちらでも入力になること', () => {
    expect(readInput({ ArrowLeft: true, KeyZ: true }, NO_TOUCH, false)).toMatchObject({ left: true, accel: true });
    expect(readInput({}, { ...NO_TOUCH, right: true, jump: true }, false)).toMatchObject({ right: true, jump: true });
  });

  it('反転中は左右だけが入れ替わること', () => {
    const input = readInput({ ArrowLeft: true, ArrowRight: false, KeyX: true }, NO_TOUCH, true);
    expect(input).toEqual({ left: false, right: true, accel: false, jump: true, jumpPressed: false });
  });
});

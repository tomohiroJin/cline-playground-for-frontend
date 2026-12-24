import { readInput } from './read-input';

const NO_KEYS = {
  left: false,
  right: false,
  forward: false,
  backward: false,
  strafeLeft: false,
  strafeRight: false,
  hide: false,
  sprint: false,
  throwStone: false,
  useSpeed: false,
};

describe('readInput', () => {
  test('何も押していなければ、すべて false を返す', () => {
    expect(readInput({}, false, false)).toEqual(NO_KEYS);
  });

  test.each([
    ['w', 'forward'],
    ['arrowup', 'forward'],
    ['s', 'backward'],
    ['arrowdown', 'backward'],
    ['a', 'strafeLeft'],
    ['arrowleft', 'strafeLeft'],
    ['d', 'strafeRight'],
    ['arrowright', 'strafeRight'],
    ['turnleft', 'left'],
    ['turnright', 'right'],
    [' ', 'hide'],
    ['shift', 'sprint'],
  ])('キー「%s」は %s だけを true にする', (key, action) => {
    expect(readInput({ [key]: true }, false, false)).toEqual({ ...NO_KEYS, [action]: true });
  });

  test('同時に押したキーをまとめて返す', () => {
    expect(readInput({ w: true, a: false, d: true }, false, false)).toEqual({
      ...NO_KEYS,
      forward: true,
      strafeRight: true,
    });
  });

  test('石投げと加速の発動は、引数の値をそのまま渡す', () => {
    expect(readInput({}, true, false)).toEqual({ ...NO_KEYS, throwStone: true });
    expect(readInput({}, false, true)).toEqual({ ...NO_KEYS, useSpeed: true });
  });
});

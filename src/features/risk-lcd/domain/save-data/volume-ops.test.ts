import { MAX_VOLUME, nextVolume, normalizeVolume } from './volume-ops';

describe('音量の段階', () => {
  it('保存されていない・壊れた値は最大にする', () => {
    [undefined, null, '2', 1.5, -1, MAX_VOLUME + 1, NaN].forEach((value) => {
      expect(normalizeVolume(value)).toBe(MAX_VOLUME);
    });
    expect(normalizeVolume(0)).toBe(0);
  });

  it('押すたびに1段下がり、消音の次は最大に戻る', () => {
    expect([3, 2, 1, 0].map(nextVolume)).toEqual([2, 1, 0, 3]);
  });
});

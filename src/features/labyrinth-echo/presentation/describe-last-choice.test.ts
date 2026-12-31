import { describeLastChoice } from './describe-last-choice';

const entry = { fl: 3, step: 2, ch: '巣を避けて壁際を通る', hp: 0, mn: -14, inf: 3 };

describe('describeLastChoice（最後の選択と失った量）', () => {
  it('選択の増減と、迷宮の侵蝕を分けて伝える', () => {
    expect(describeLastChoice(entry, { hp: -6, mn: -2 })).toEqual({ choice: '巣を避けて壁際を通る', effect: '精神 −14・侵蝕（体力 −6 精神 −2）' });
  });

  it('侵蝕がなければ、選択の増減だけを伝える', () => {
    expect(describeLastChoice({ ...entry, hp: 5 }, null)?.effect).toBe('体力 +5・精神 −14');
  });

  it('何も減っていなければ、その旨を伝える', () => {
    expect(describeLastChoice({ ...entry, mn: 0 }, null)?.effect).toBe('体力・精神の変化なし');
  });

  it('まだ何も選んでいなければ、何も返さない', () => {
    expect(describeLastChoice(undefined, null)).toBeUndefined();
  });
});

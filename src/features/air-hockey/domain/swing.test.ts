import { hasOvertaken, isSameSwing, isStrongerShot } from './swing';

describe('マレットのひと振り', () => {
  it('同じマレットが短い間に続けて触れたら、同じひと振りとみなす', () => {
    const last = { side: 'player' as const, at: 1000, speed: 10 };
    expect(isSameSwing(last, 'player', 1100)).toBe(true);
    expect(isSameSwing(last, 'player', 1200)).toBe(false);
    expect(isSameSwing(last, 'cpu', 1100)).toBe(false);
    expect(isSameSwing(undefined, 'player', 1100)).toBe(false);
  });

  it('はっきり速くなったときだけ、強い打球とみなす（頭打ちの速さより上の差は見ない）', () => {
    expect(isStrongerShot(14, 8, 16)).toBe(true);
    expect(isStrongerShot(10, 8, 16)).toBe(false);
    expect(isStrongerShot(28, 16, 16)).toBe(false);
  });

  describe('追い越し', () => {
    // (0, 100) から (0, 0) まで上へ動いたマレット
    const mallet = { x: 0, y: 0, vx: 0, vy: -100 };

    it('移動の途中にいた相手を追い越したと分かる', () => {
      expect(hasOvertaken(mallet, { x: 10, y: 40 }, 63)).toBe(true);
    });

    it.each([
      ['まだ前にいる', { x: 0, y: -20 }],
      ['動き始めた位置より後ろにいる', { x: 0, y: 140 }],
      ['横に離れている', { x: 80, y: 40 }],
    ])('%s相手は、追い越していない', (_label, target) => {
      expect(hasOvertaken(mallet, target, 63)).toBe(false);
    });

    it('動いていないマレットは、追い越さない', () => {
      expect(hasOvertaken({ ...mallet, vy: 0 }, { x: 0, y: 0 }, 63)).toBe(false);
    });
  });
});

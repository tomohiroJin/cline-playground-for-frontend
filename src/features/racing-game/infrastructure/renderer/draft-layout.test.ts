import { findDraftCardAt, getDraftCardX } from './draft-layout';

describe('draft-layout', () => {
  it('3枚のカードを画面の中央に並べる', () => {
    expect([0, 1, 2].map(i => getDraftCardX(i, 3))).toEqual([150, 360, 570]);
  });

  it('座標にあるカードの番号を返す', () => {
    expect([240, 450, 660].map(x => findDraftCardAt(x, 345, 3))).toEqual([0, 1, 2]);
  });

  it.each([
    ['左の外', 149, 345],
    ['カードのすき間', 345, 345],
    ['右の外', 751, 345],
    ['上', 450, 219],
    ['下', 450, 471],
  ])('カードの%sは -1 を返す', (_, x, y) => {
    expect(findDraftCardAt(x, y, 3)).toBe(-1);
  });
});

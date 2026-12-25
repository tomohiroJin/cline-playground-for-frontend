import { COLORS, contrastRatio } from './colors';

describe('colors（色と明暗比）', () => {
  it.each([
    ['生成りの文字／漆黒の地', COLORS.kinari, COLORS.shikkoku, 4.5],
    ['生成りの文字／黒の地', COLORS.kinari, COLORS.kuro, 4.5],
    ['朱の記号／漆黒の地', COLORS.shu, COLORS.shikkoku, 4.5],
    ['朱の模様／黒の地', COLORS.shu, COLORS.kuro, 3],
    ['黄土の印／漆黒の地', COLORS.oudo, COLORS.shikkoku, 4.5],
  ])('%s の明暗比が足りている', (_name, foreground, background, minimum) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(minimum);
  });

  it('白と黒の明暗比は 21 になる', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });
});

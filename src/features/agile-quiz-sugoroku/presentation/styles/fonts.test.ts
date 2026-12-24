import { FONTS } from './fonts';

describe('FONTS - フォント設定', () => {
  it('monoとjpが定義されている', () => {
    expect(FONTS.mono).toContain('monospace');
    expect(FONTS.jp).toContain('sans-serif');
  });

  it('Object.freeze で凍結されている', () => {
    expect(Object.isFrozen(FONTS)).toBe(true);
  });
});

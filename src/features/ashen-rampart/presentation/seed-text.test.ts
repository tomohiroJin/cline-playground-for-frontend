import { parseSeedText } from './seed-text';

describe('parseSeedText', () => {
  it('数字だけの文字列は数にする', () => {
    expect(parseSeedText('12')).toBe(12);
    expect(parseSeedText('0')).toBe(0);
  });

  it.each(['1e3', '12abc', '', ' 12', '-3'])('数字だけでない %p は undefined', (text) => {
    expect(parseSeedText(text)).toBeUndefined();
  });
});

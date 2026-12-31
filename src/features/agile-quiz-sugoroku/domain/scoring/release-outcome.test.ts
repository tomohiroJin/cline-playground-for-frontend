/**
 * 評価に応じた結末のテスト
 */
import { getReleaseOutcome } from './release-outcome';

describe('getReleaseOutcome', () => {
  it('D 評価では、成功とは言わずリリース延期にする', () => {
    expect(getReleaseOutcome('D')).toMatchObject({ released: false, title: 'リリース延期' });
  });

  it.each(['S', 'A', 'B', 'C'])('%s 評価ではリリースに成功する', (grade) => {
    expect(getReleaseOutcome(grade)).toMatchObject({ released: true, title: 'BUILD SUCCESS' });
  });
});

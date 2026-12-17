import { readSeedFromUrl } from './url-seed';

describe('readSeedFromUrl', () => {
  it('?seed=123 は 123 を返す', () => {
    expect(readSeedFromUrl('?seed=123')).toBe(123);
  });
  it('seed が複数あるときは最初の値を使う（毎回同じ結果になる）', () => {
    expect(readSeedFromUrl('?seed=1&seed=2')).toBe(1);
  });
  it('上限ちょうど（2147483647）と下限（1）は受け付ける', () => {
    expect(readSeedFromUrl('?seed=2147483647')).toBe(2147483647);
    expect(readSeedFromUrl('?seed=1')).toBe(1);
  });
  it.each(['?seed=', '?seed=abc', '?seed=-1', '?seed=1.5', '?seed=0', '?seed=2147483648', '', '?other=5'])(
    '%s は無視する（undefined）',
    (search) => {
      expect(readSeedFromUrl(search)).toBeUndefined();
    }
  );
});

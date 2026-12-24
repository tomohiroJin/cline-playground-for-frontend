import { extractImageName } from './extract-image-name';

describe('extractImageName', () => {
  it('ファイルパスから拡張子を除いたファイル名を取り出す', () => {
    expect(extractImageName('/images/default/sunset_candy_shop.webp')).toBe('sunset_candy_shop');
  });

  it('空の文字列の場合は「Unknown」を返す', () => {
    expect(extractImageName('')).toBe('Unknown');
  });
});

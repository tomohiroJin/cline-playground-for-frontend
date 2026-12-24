import { registerCardImageLoader } from '../card-image';

// カード画像を Node で読むための登録のテスト

type Extensions = Parameters<typeof registerCardImageLoader>[0];

describe('registerCardImageLoader', () => {
  it.each(['.webp', '.png', '.jpg', '.jpeg', '.svg'])(
    '%s の import が、画像のファイルパスになる',
    (extension) => {
      const extensions: Extensions = {};
      registerCardImageLoader(extensions);

      const loaded: { exports: unknown } = { exports: undefined };
      extensions[extension](loaded, `/x/card${extension}`);

      expect(loaded.exports).toBe(`/x/card${extension}`);
    }
  );

  it('画像以外の読み方は変えない', () => {
    const loadScript = jest.fn();
    const extensions: Extensions = { '.js': loadScript };
    registerCardImageLoader(extensions);

    expect(extensions['.js']).toBe(loadScript);
  });
});

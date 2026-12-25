import { manifest } from './manifest';
import { FONT_FAMILY } from './presentation/theme';

describe('manifest（宵）', () => {
  it('明朝体の Shippori Mincho を、太さ 400 と 700 で読み込む', () => {
    expect(manifest.font).toBe('Shippori+Mincho:wght@400;700');
  });

  it('画面の書体は、読み込むフォントを先頭に、第2候補の Noto Serif JP、端末の明朝体の順に指定する', () => {
    expect(FONT_FAMILY).toBe("'Shippori Mincho', 'Noto Serif JP', serif");
  });

  it('読み込むフォントの名前と、画面の書体の先頭が合っている', () => {
    const loaded = (manifest.font ?? '').split(':')[0]?.replace(/\+/g, ' ');

    expect(FONT_FAMILY.startsWith(`'${loaded}'`)).toBe(true);
  });
});

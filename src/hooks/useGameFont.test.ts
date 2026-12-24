import { renderHook } from '@testing-library/react';
import { useGameFont } from './useGameFont';

/** Google Fonts の link の URL 一覧を取得するヘルパー */
const getFontHrefs = (): string[] =>
  Array.from(
    document.head.querySelectorAll<HTMLLinkElement>(
      'link[rel="stylesheet"][href^="https://fonts.googleapis.com/"]'
    )
  ).map((link) => link.href);

describe('useGameFont', () => {
  afterEach(() => {
    expect(getFontHrefs()).toEqual([]);
  });

  it('指定したフォントを1つだけ読み込み、アンマウントで取り除く', () => {
    const { unmount } = renderHook(() => useGameFont('Silkscreen:wght@400;700'));
    expect(getFontHrefs()).toEqual([
      'https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap',
    ]);

    unmount();
    expect(getFontHrefs()).toEqual([]);
  });

  it('フォントの指定が無ければ何も読み込まない', () => {
    renderHook(() => useGameFont(undefined));

    expect(getFontHrefs()).toEqual([]);
  });

  it('指定が変わったら前のフォントを取り除く', () => {
    const { rerender, unmount } = renderHook(({ font }) => useGameFont(font), {
      initialProps: { font: 'Font+A' },
    });
    rerender({ font: 'Font+B' });

    expect(getFontHrefs()).toEqual([
      'https://fonts.googleapis.com/css2?family=Font+B&display=swap',
    ]);
    unmount();
  });
});

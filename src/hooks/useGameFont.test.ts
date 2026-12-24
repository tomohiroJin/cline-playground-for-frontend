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

  it.each([
    [
      'risk-lcd',
      'https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap',
    ],
    [
      'keys-and-arms',
      'https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap',
    ],
  ])('%s の専用フォントを1つだけ読み込み、アンマウントで取り除く', (gameId, href) => {
    const { unmount } = renderHook(() => useGameFont(gameId));

    expect(getFontHrefs()).toEqual([href]);

    unmount();

    expect(getFontHrefs()).toEqual([]);
  });

  it.each(['air-hockey', 'unknown-game'])('専用フォントを持たない %s では何も読み込まない', (gameId) => {
    const { unmount } = renderHook(() => useGameFont(gameId));

    expect(getFontHrefs()).toEqual([]);

    unmount();
  });
});

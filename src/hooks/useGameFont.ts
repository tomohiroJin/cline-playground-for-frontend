import { useEffect, useRef } from 'react';

/**
 * ゲーム専用フォントを動的に読み込むフック
 * ゲームページに遷移した際にのみフォントを読み込み、
 * ページ離脱時に link 要素を削除する
 * @param font manifest の font（Google Fonts の family 指定）。無ければ何もしない
 */
export const useGameFont = (font: string | undefined): void => {
  const linkRef = useRef<HTMLLinkElement | null>(null);

  useEffect(() => {
    if (!font) return;

    const href = `https://fonts.googleapis.com/css2?family=${font}&display=swap`;

    // 既に同じフォントが読み込まれている場合はスキップ
    const existing = document.querySelector(`link[href="${href}"]`);
    if (existing) return;

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
    linkRef.current = link;

    return () => {
      if (linkRef.current && document.head.contains(linkRef.current)) {
        document.head.removeChild(linkRef.current);
        linkRef.current = null;
      }
    };
  }, [font]);
};

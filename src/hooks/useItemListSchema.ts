import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SITE_BASE_URL } from '../constants/site-seo-data';
import { GAMES } from '../games';

/**
 * ホームページ用 ItemList 構造化データを挿入するフック
 *
 * ホームページ（/）でのみ動作し、それ以外のパスではスキップする。
 * アンマウント時にクリーンアップする。
 */
export const useItemListSchema = (): void => {
  const { pathname } = useLocation();
  const isHomePage = pathname === '/';

  useEffect(() => {
    if (!isHomePage) return;

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      '@id': `${SITE_BASE_URL}/#gamelist`,
      name: 'Game Platform ゲーム一覧',
      description: `${GAMES.length}種類の無料ブラウザゲーム`,
      numberOfItems: GAMES.length,
      itemListElement: GAMES.map((game, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${SITE_BASE_URL}${game.path}`,
        name: game.title,
        description: game.seoDescription,
      })),
    };

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    // XSS 対策: textContent で安全に挿入
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);

    return () => {
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };
  }, [isHomePage]);
};

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { GAMES } from '../games';
import { findGameByPath } from '../shared/game-manifest';

/** 情報ページのパスとタイトルの対応表 */
const PAGE_TITLES: Readonly<Record<string, string>> = {
  '/about': 'サイトについて | Game Platform',
  '/privacy-policy': 'プライバシーポリシー | Game Platform',
  '/terms': '利用規約 | Game Platform',
  '/contact': 'お問い合わせ | Game Platform',
};

const DEFAULT_TITLE = 'Game Platform';

/**
 * 現在のルートに応じて document.title を動的に設定するフック
 */
export const useDocumentTitle = (): void => {
  const { pathname } = useLocation();

  useEffect(() => {
    const game = findGameByPath(GAMES, pathname);
    document.title = game
      ? `${game.title} | Game Platform`
      : (PAGE_TITLES[pathname] ?? DEFAULT_TITLE);
  }, [pathname]);
};

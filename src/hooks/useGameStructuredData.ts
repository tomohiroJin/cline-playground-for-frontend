import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { SITE_BASE_URL } from '../constants/site-seo-data';
import { GAMES } from '../games';
import { findGameByPath } from '../shared/game-manifest';
import { useStructuredData } from './useStructuredData';

/**
 * 現在のルートに応じたゲーム構造化データ（VideoGame + BreadcrumbList）を挿入するフック
 * ゲームページでのみ動作し、非ゲームページではスキップする
 */
export const useGameStructuredData = (): void => {
  const { pathname } = useLocation();
  const game = findGameByPath(GAMES, pathname);
  const isGamePage = game !== undefined;

  const videoGameData = useMemo(
    () => ({
      name: game?.title ?? '',
      description: game?.seoDescription ?? '',
      url: game ? `${SITE_BASE_URL}${game.path}` : '',
    }),
    [game]
  );

  const breadcrumbData = useMemo(
    () => ({
      items: game
        ? [
            { name: 'ホーム', url: `${SITE_BASE_URL}/` },
            { name: game.title, url: `${SITE_BASE_URL}${game.path}` },
          ]
        : [],
    }),
    [game]
  );

  // VideoGame スキーマ
  useStructuredData({
    type: 'VideoGame',
    data: videoGameData,
    skip: !isGamePage,
  });

  // BreadcrumbList スキーマ
  useStructuredData({
    type: 'BreadcrumbList',
    data: breadcrumbData,
    skip: !isGamePage,
  });
};

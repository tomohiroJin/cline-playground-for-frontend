import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { META_DESCRIPTIONS, SITE_BASE_URL, SITE_NAME } from '../constants/site-seo-data';
import { GAMES } from '../games';
import { findGameByPath } from '../shared/game-manifest';

/** 保存する元の OGP 値 */
interface OriginalOgp {
  readonly title: string;
  readonly description: string;
  readonly url: string;
}

/** 情報ページの OGP タイトルマッピング */
const PAGE_OGP_TITLES: Readonly<Record<string, string>> = {
  '/about': `サイトについて - ${SITE_NAME}`,
  '/privacy-policy': `プライバシーポリシー - ${SITE_NAME}`,
  '/terms': `利用規約 - ${SITE_NAME}`,
  '/contact': `お問い合わせ - ${SITE_NAME}`,
};

/** OGP メタタグの content を取得 */
const getOgContent = (property: string): string =>
  document.querySelector(`meta[property="${property}"]`)?.getAttribute('content') ?? '';

/** OGP メタタグの content を設定 */
const setOgContent = (property: string, content: string): void => {
  const meta = document.querySelector(`meta[property="${property}"]`);
  if (meta) {
    meta.setAttribute('content', content);
  }
};

/**
 * 現在のルートに応じて OGP メタタグを動的に更新するフック
 * ゲームページと情報ページ（about, privacy-policy, terms, contact）の両方に対応
 */
export const useOgpUpdate = (): void => {
  const { pathname } = useLocation();
  const originalRef = useRef<OriginalOgp | undefined>(undefined);

  useEffect(() => {
    // 初回のみ元の OGP 値を保存
    if (originalRef.current === undefined) {
      originalRef.current = {
        title: getOgContent('og:title'),
        description: getOgContent('og:description'),
        url: getOgContent('og:url'),
      };
    }

    const game = findGameByPath(GAMES, pathname);
    const pageTitle = PAGE_OGP_TITLES[pathname];
    const description = META_DESCRIPTIONS[pathname];

    if (game) {
      // ゲームページ
      setOgContent('og:title', `${game.title} - ${SITE_NAME}`);
      setOgContent('og:description', game.seoDescription);
      setOgContent('og:url', `${SITE_BASE_URL}${game.path}`);
    } else if (pageTitle && description) {
      // 情報ページ（about, privacy-policy, terms, contact）
      setOgContent('og:title', pageTitle);
      setOgContent('og:description', description);
      setOgContent('og:url', `${SITE_BASE_URL}${pathname}`);
    }

    return () => {
      if (originalRef.current) {
        setOgContent('og:title', originalRef.current.title);
        setOgContent('og:description', originalRef.current.description);
        setOgContent('og:url', originalRef.current.url);
      }
    };
  }, [pathname]);
};

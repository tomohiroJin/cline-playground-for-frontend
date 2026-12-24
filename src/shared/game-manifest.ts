import type { ComponentType } from 'react';

/**
 * ゲーム1本分の登録情報
 * 各 features/<id>/manifest.ts がこの型の値を公開する。
 * manifest が静的に import してよいのは型とカード画像だけ。
 */
export interface GameManifest {
  /** features のフォルダ名と同じ */
  readonly id: string;
  /** ゲームページの URL（例: /falling-shooter） */
  readonly path: string;
  /** 一覧・タブ・SEO・注意書きで共通の題名 */
  readonly title: string;
  /** 一覧カードの説明 */
  readonly cardDescription: string;
  /** 検索・共有用の説明 */
  readonly seoDescription: string;
  /** カード画像の URL（静的 import） */
  readonly cardImage: string;
  /** プレイ前の注意事項 */
  readonly notice: {
    readonly hasAudio: boolean;
    readonly hasFlashing: boolean;
    readonly recommendedDevice: 'pc' | 'both';
  };
  /**
   * Google Fonts の family 指定。使うゲームだけ持つ
   * 書いただけでは読み込まれない。ページ側で useGameFont('<id>') を呼んで初めて読み込まれる
   */
  readonly font?: string;
  /** sitemap の lastmod */
  readonly lastModified: string;
  /** ゲームページの遅延読み込み */
  readonly loadPage: () => Promise<{ default: ComponentType }>;
}

/** URL のパスからゲームを探す */
export const findGameByPath = (
  games: readonly GameManifest[],
  path: string
): GameManifest | undefined => games.find((game) => game.path === path);

/** id からゲームを探す */
export const findGameById = (
  games: readonly GameManifest[],
  id: string
): GameManifest | undefined => games.find((game) => game.id === id);

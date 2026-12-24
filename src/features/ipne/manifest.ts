import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/ipne_card_bg.webp';

export const manifest: GameManifest = {
  id: 'ipne',
  path: '/ipne',
  title: 'IPNE',
  cardDescription:
    'シンプルな迷路脱出ゲーム。ゴールを目指して迷宮を探索し、脱出を目指せ。キーボードまたはタッチ操作に対応。',
  seoDescription:
    'ターン制ローグライクRPG。戦略的なバトルとダンジョン探索が楽しめる。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: true, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-03-23',
  loadPage: () => import(/* webpackChunkName: "IpnePage" */ '../../pages/IpnePage'),
};

import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/non_brake_descent_card_bg.webp';

export const manifest: GameManifest = {
  id: 'non-brake-descent',
  path: '/non-brake-descent',
  title: 'Non-Brake Descent',
  cardDescription:
    'ハイスピード下り坂をノンブレーキで駆け抜けるスリリングアクション。ジャンプと加速を駆使して障害物を回避し、限界スコアに挑め。',
  seoDescription:
    'ブレーキなしで坂道を駆け下りるアクションゲーム。障害物を避けながらゴールを目指せ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-03-23',
  loadPage: () => import('../../pages/NonBrakeDescentPage'),
};

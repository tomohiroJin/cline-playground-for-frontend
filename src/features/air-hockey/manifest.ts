import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/air_hockey_card_bg.webp';

export const manifest: GameManifest = {
  id: 'air-hockey',
  path: '/air-hockey',
  title: 'Air Hockey',
  cardDescription:
    'アイテムや障害物が登場する、ハイスピードなエアホッケー対戦！スプリットパックや透明化など、多彩なギミックでCPUに挑もう。',
  seoDescription:
    'リアルな物理演算で楽しむエアホッケー。直感的な操作でテンポの良い対戦が楽しめます。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: true, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-03-23',
  loadPage: () => import('../../pages/AirHockeyPage'),
};

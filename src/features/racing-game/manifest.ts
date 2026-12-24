import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/racing_card_bg.webp';

export const manifest: GameManifest = {
  id: 'racing-game',
  path: '/racing',
  title: 'Racing Game',
  cardDescription:
    'ダイナミックなコースを駆け抜ける、トップダウンレーシング！2P対戦やCPU戦、多彩なコースとカスタマイズで最速を目指せ。',
  seoDescription:
    'スピード感あふれるレースゲーム。コースを駆け抜けてベストタイムを目指せ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'pc' },
  lastModified: '2026-03-23',
  loadPage: () => import('../../pages/RacingGamePage'),
};

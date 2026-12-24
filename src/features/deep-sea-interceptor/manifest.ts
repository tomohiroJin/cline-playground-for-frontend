import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/deep_sea_shooter_card_bg.webp';

export const manifest: GameManifest = {
  id: 'deep-sea-interceptor',
  path: '/deep-sea-shooter',
  title: 'Deep Sea Interceptor',
  cardDescription:
    '深海を舞台にした縦スクロールシューティング。チャージショットとアイテムを駆使して、迫りくる深海の脅威を撃退せよ。美しい深海のビジュアルと爽快な破壊エフェクト。',
  seoDescription:
    '深海を舞台にしたシューティングゲーム。迫りくる敵を迎撃し、海の平和を守れ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: false, hasFlashing: true, recommendedDevice: 'both' },
  lastModified: '2026-03-23',
  loadPage: () => import(/* webpackChunkName: "DeepSeaShooterPage" */ '../../pages/DeepSeaShooterPage'),
};

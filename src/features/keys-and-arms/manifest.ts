import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/keys_and_arms_card_bg.webp';

export const manifest: GameManifest = {
  id: 'keys-and-arms',
  path: '/keys-and-arms',
  title: 'KEYS & ARMS',
  cardDescription:
    'レトロLCD風の3ステージアクション。洞窟、草原、城塞を巡りながらスコアを積み上げる。キーボードとタッチの両操作に対応。',
  seoDescription:
    '鍵と武器を駆使するアクションRPG。ダンジョンを攻略し、強力な装備を手に入れろ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: true, hasFlashing: true, recommendedDevice: 'both' },
  font: 'Press+Start+2P',
  lastModified: '2026-03-23',
  loadPage: () => import(/* webpackChunkName: "KeysAndArmsPage" */ '../../pages/KeysAndArmsPage'),
};

import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/labyrinth_echo_card_bg.webp';

export const manifest: GameManifest = {
  id: 'labyrinth-echo',
  path: '/labyrinth-echo',
  title: '迷宮の残響',
  cardDescription:
    'テキスト探索×判断×ローグライトRPG。不確かな情報の中で選択を重ね、迷宮からの生還を目指せ。周回で知見を継承し、深淵の攻略に挑む。',
  seoDescription:
    'テキスト探索×判断×ローグライトRPG。不確かな情報の中で選択を重ね、迷宮からの生還を目指せ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-03-23',
  loadPage: () => import(/* webpackChunkName: "LabyrinthEchoPage" */ '../../pages/LabyrinthEchoPage'),
};

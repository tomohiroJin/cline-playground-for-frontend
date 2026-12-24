import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/primal_path_card_bg.webp';

export const manifest: GameManifest = {
  id: 'primal-path',
  path: '/primal-path',
  title: '原始進化録 - PRIMAL PATH',
  cardDescription:
    '三大文明を育て進化を重ねる自動戦闘ローグライト。シナジービルド・ランダムイベント・実績＆チャレンジで毎回異なる冒険が待つ。',
  seoDescription:
    '三大文明を育て進化を重ねる自動戦闘ローグライト。シナジービルドで毎回異なる冒険が待つ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: true, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-03-23',
  loadPage: () => import(/* webpackChunkName: "PrimalPathPage" */ '../../pages/PrimalPathPage'),
};

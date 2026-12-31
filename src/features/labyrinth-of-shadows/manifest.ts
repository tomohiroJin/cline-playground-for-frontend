import type { GameManifest } from '../../shared/game-manifest';
import cardImage from './assets/card.webp';

export const manifest: GameManifest = {
  id: 'labyrinth-of-shadows',
  path: '/maze-horror',
  title: 'Labyrinth of Shadows',
  cardDescription:
    '石牢で目覚めたあなたの手には、灯りがひとつ。格子の陰に身を沈めて影をやり過ごし、鍵を集めて扉の先を目指す3D迷宮ホラー。',
  seoDescription:
    '暗闇の迷宮を探索するホラーアドベンチャー。緊張感あふれる雰囲気の中、出口を目指せ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: true, hasFlashing: true, recommendedDevice: 'pc' },
  lastModified: '2026-12-31',
  loadPage: () => import('./presentation/LabyrinthOfShadowsPage'),
};

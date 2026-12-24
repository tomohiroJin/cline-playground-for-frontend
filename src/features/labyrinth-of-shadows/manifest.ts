import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/maze_horror_card_bg.webp';

export const manifest: GameManifest = {
  id: 'labyrinth-of-shadows',
  path: '/maze-horror',
  title: 'Labyrinth of Shadows',
  cardDescription:
    '迫りくる影から逃げながら鍵を集める3D迷宮ホラー。音を頼りに敵の位置を把握し、隠れながら脱出を目指せ。恐怖と緊張感のあるかくれんぼアクション。',
  seoDescription:
    '暗闇の迷宮を探索するホラーアドベンチャー。緊張感あふれる雰囲気の中、出口を目指せ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: true, hasFlashing: true, recommendedDevice: 'pc' },
  lastModified: '2026-03-23',
  loadPage: () => import('../../pages/MazeHorrorPage'),
};

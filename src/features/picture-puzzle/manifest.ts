import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/puzzle_card_bg.webp';

export const manifest: GameManifest = {
  id: 'picture-puzzle',
  path: '/puzzle',
  title: 'Picture Puzzle',
  cardDescription:
    '美しい画像を使ったクラシックなスライドパズル。難易度調整機能付きで、初心者から上級者まで楽しめます。',
  seoDescription:
    '美しい画像を使ったクラシックなスライドパズル。難易度調整機能付きで、初心者から上級者まで楽しめます。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-03-23',
  loadPage: () => import('../../pages/PuzzlePage'),
};

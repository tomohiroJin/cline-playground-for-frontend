import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/falling_shooter_card_bg.webp';

export const manifest: GameManifest = {
  id: 'falldown-shooter',
  path: '/falling-shooter',
  title: 'Falldown Shooter',
  cardDescription:
    '迫りくるブロックを撃ち落とせ！ パズルとシューティングが融合した新感覚ゲーム。必殺技やパワーアップを駆使してハイスコアを目指そう。',
  seoDescription:
    '落下しながら敵を撃破するシューティングゲーム。反射神経と判断力が試される。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: false, hasFlashing: true, recommendedDevice: 'both' },
  lastModified: '2026-03-23',
  loadPage: () => import('../../pages/FallingShooterPage'),
};

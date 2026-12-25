import type { GameManifest } from '../../shared/game-manifest';
import cardImage from './assets/card.svg';

// 題名と説明は仮のもの（.docs/hyakki-20261225-01/decisions.md の「仮に置いている」）
export const manifest: GameManifest = {
  id: 'hyakki-yoi',
  path: '/hyakki-yoi',
  title: '百鬼うつし・宵 ― 絵巻を写す',
  cardDescription: '虫食いの絵巻を一体ずつ写すお絵かきロジック。余白の謎かけから正体を見立て、十二の妖怪をそろえる。',
  seoDescription: '妖怪絵巻を題材にしたお絵かきロジック（ノノグラム）。謎かけを手がかりに正体を見立てながら、十二体の絵を写して絵巻を完成させる。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  // 明朝体（Shippori Mincho、SIL Open Font License 1.1）。Google Fonts から、このゲームのページを開いたときだけ読み込む。
  // 字の並びは presentation/theme.ts の FONT_FAMILY と合わせる
  font: 'Shippori+Mincho:wght@400;700',
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-12-25',
  loadPage: () => import(/* webpackChunkName: "HyakkiYoiPage" */ './presentation/HyakkiYoiPage'),
};

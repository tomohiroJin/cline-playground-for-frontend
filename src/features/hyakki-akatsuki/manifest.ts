import type { GameManifest } from '../../shared/game-manifest';
import cardImage from './assets/card.svg';

// 題名と説明は仮のもの（.docs/hyakki-20261225-01/decisions.md の「仮に置いている」）
export const manifest: GameManifest = {
  id: 'hyakki-akatsuki',
  path: '/hyakki-akatsuki',
  title: '百鬼うつし・暁 ― 辻をやり過ごす',
  cardDescription: '百鬼夜行の夜、7×7の辻で行列をやり過ごすターン制の位置取りゲーム。近づいて形を覚え、夜明けまで生き延びる。',
  seoDescription: '百鬼夜行を題材にしたターン制の位置取りゲーム。7×7の盤面で妖怪の行列をやり過ごし、見た形を覚えて夜明けを待つ。運に頼らない一手ごとの読み合い。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  // 札と文章の明朝体。Shippori Mincho（SIL Open Font License 1.1）を Google Fonts から、このゲームのページでだけ読み込む
  font: 'Shippori+Mincho:wght@400;700',
  lastModified: '2026-12-25',
  loadPage: () => import(/* webpackChunkName: "HyakkiAkatsukiPage" */ './presentation/HyakkiAkatsukiPage'),
};

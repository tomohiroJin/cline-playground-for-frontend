import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/agile_quiz_sugoroku_card_bg.webp';

export const manifest: GameManifest = {
  id: 'agile-quiz-sugoroku',
  path: '/agile-quiz-sugoroku',
  title: 'Agile Quiz Sugoroku',
  cardDescription:
    'アジャイル・スクラム学習クイズゲーム。3スプリントを走破し、エンジニアタイプを診断。技術的負債が溜まると緊急対応イベントが発生！',
  seoDescription:
    'アジャイル開発の知識を試すクイズすごろく。遊びながらスクラムやXPを学べる。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: true, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-03-23',
  loadPage: () => import(/* webpackChunkName: "AgileQuizSugorokuPage" */ '../../pages/AgileQuizSugorokuPage'),
};

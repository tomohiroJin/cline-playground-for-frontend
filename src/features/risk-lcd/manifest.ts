import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/risk_lcd_card_bg.webp';

export const manifest: GameManifest = {
  id: 'risk-lcd',
  path: '/risk-lcd',
  title: 'RISK LCD',
  cardDescription:
    '液晶ゲーム機風の3レーン回避アクション×ローグライト。予告を読み、パークを重ねてビルドを構築。リスクとリターンのバランスで高スコアを狙え。',
  seoDescription:
    'リスク管理をテーマにしたLCD風ストラテジーゲーム。限られたリソースで最適な判断を下せ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: true, hasFlashing: false, recommendedDevice: 'both' },
  font: 'Silkscreen:wght@400;700',
  lastModified: '2026-03-23',
  loadPage: () => import(/* webpackChunkName: "RiskLcdPage" */ '../../pages/RiskLcdPage'),
};

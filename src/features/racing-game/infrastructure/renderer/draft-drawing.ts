// カード選択の画面の描画

import type { Card } from '../../domain/card/types';
import { CANVAS } from './constants';
import { getDraftCardPosition, WIDE_DRAFT, type DraftLayout } from './draft-layout';

/** レアリティ別背景色 */
const RARITY_COLORS: Record<string, string> = {
  R: '#4a5568',
  SR: '#d69e2e',
  SSR: '#e53e3e',
};

/** カテゴリ別ラベル */
const CAT_LABELS: Record<string, string> = {
  speed: '⚡スピード',
  handling: '🔄ハンドリング',
  defense: '🛡️防御',
  special: '✨特殊',
};

/** イージング関数（easeOutBack） */
const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** 幅に収まるよう1文字ずつ折り返して描く */
const fillWrappedText = (
  c: CanvasRenderingContext2D, text: string, x: number, top: number, maxWidth: number, lineHeight: number,
): void => {
  let line = '';
  let y = top;
  for (const ch of text) {
    const test = line + ch;
    if (c.measureText(test).width > maxWidth) {
      c.fillText(line, x, y);
      line = ch;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) c.fillText(line, x, y);
};

/** レアリティの文字の色 */
const rarityTextColor = (rarity: Card['rarity']): string =>
  rarity === 'SSR' ? '#ffd700' : rarity === 'SR' ? '#c0c0c0' : '#cd7f32';

/** 縦長のカードの中身（中央ぞろえ） */
const drawColumnCardText = (
  c: CanvasRenderingContext2D, card: Card, x: number, y: number, layout: DraftLayout & { direction: 'columns' },
): void => {
  const { width, height, font, offset } = layout;
  const center = x + width / 2;

  c.fillStyle = '#fff';
  c.font = `${font.icon}px Arial`;
  c.textAlign = 'center';
  c.fillText(card.icon, center, y + offset.icon);

  c.font = `bold ${font.name}px Arial`;
  c.fillText(card.name, center, y + offset.name);

  // レアリティバッジ
  c.font = `bold ${font.rarity}px Arial`;
  c.fillStyle = rarityTextColor(card.rarity);
  c.fillText(`[${card.rarity}]`, center, y + offset.rarity);

  // 区切り線
  c.strokeStyle = 'rgba(255,255,255,0.3)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 15, y + offset.divider);
  c.lineTo(x + width - 15, y + offset.divider);
  c.stroke();

  // 効果説明文
  c.fillStyle = '#e2e8f0';
  c.font = `${font.description}px Arial`;
  fillWrappedText(c, card.description, center, y + offset.description, width - 30, Math.round(font.description * 1.4));

  // カテゴリ
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.font = `${font.category}px Arial`;
  c.fillText(CAT_LABELS[card.category] || card.category, center, y + height - offset.category);
};

/** 横長のカードの中身（左にアイコン、右に名前と説明） */
const drawRowCardText = (
  c: CanvasRenderingContext2D, card: Card, x: number, y: number, layout: DraftLayout,
): void => {
  const { width, height, font } = layout;
  const textX = x + 110;
  const nameY = y + 38;

  c.fillStyle = '#fff';
  c.font = `${font.icon}px Arial`;
  c.textAlign = 'center';
  c.fillText(card.icon, x + 58, y + height / 2);

  c.textAlign = 'left';
  c.font = `bold ${font.name}px Arial`;
  c.fillText(card.name, textX, nameY);

  c.textAlign = 'right';
  c.font = `bold ${font.rarity}px Arial`;
  c.fillStyle = rarityTextColor(card.rarity);
  c.fillText(`[${card.rarity}]`, x + width - 20, nameY);

  c.textAlign = 'left';
  c.fillStyle = '#e2e8f0';
  c.font = `${font.description}px Arial`;
  fillWrappedText(c, card.description, textX, y + 96, x + width - 20 - textX, 50);
};

/** 個別カード描画 */
const renderDraftCard = (
  c: CanvasRenderingContext2D,
  card: Card,
  x: number,
  y: number,
  layout: DraftLayout,
  isSelected: boolean,
  confirmed: boolean,
  alpha: number
): void => {
  const { width: cardW, height: cardH } = layout;
  c.globalAlpha = confirmed && !isSelected ? 0.3 : alpha;

  // カード影
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.beginPath();
  c.roundRect(x + 4, y + 4, cardW, cardH, 12);
  c.fill();

  // カード本体
  c.fillStyle = RARITY_COLORS[card.rarity] || '#4a5568';
  c.beginPath();
  c.roundRect(x, y, cardW, cardH, 12);
  c.fill();

  // 選択中の光彩
  if (isSelected && !confirmed) {
    c.strokeStyle = '#ffeb3b';
    c.lineWidth = layout.direction === 'rows' ? 8 : 3;
    c.shadowColor = '#ffeb3b';
    c.shadowBlur = 15;
    c.beginPath();
    c.roundRect(x, y, cardW, cardH, 12);
    c.stroke();
    c.shadowBlur = 0;
  }

  if (layout.direction === 'rows') drawRowCardText(c, card, x, y, layout);
  else drawColumnCardText(c, card, x, y, layout);
};

/** カード選択の見出しと残り時間 */
const drawDraftHeading = (
  c: CanvasRenderingContext2D, layout: DraftLayout, playerName: string, lapNum: number, timer: number, maxTimer: number,
): void => {
  const center = CANVAS.WIDTH / 2;
  const timerColor = timer / maxTimer > 0.3 ? '#4ade80' : '#ef4444';
  const timerText = `残り ${Math.ceil(timer)}秒`;
  c.textBaseline = 'middle';

  // カードで縦の場所を使い切るので、見出しと残り時間を1行にまとめる
  if (layout.direction === 'rows') {
    const { x } = getDraftCardPosition(layout, 0, 1);
    c.fillStyle = '#fff';
    c.font = 'bold 40px Arial';
    c.textAlign = 'left';
    c.fillText(`${playerName} カードを1枚選ぶ`, x, 48);
    c.fillStyle = timerColor;
    c.textAlign = 'right';
    c.fillText(timerText, x + layout.width, 48);
    return;
  }

  const small = layout !== WIDE_DRAFT;
  c.fillStyle = '#ffeb3b';
  c.font = 'bold 28px Arial';
  c.textAlign = 'center';
  c.fillText(`ラップ ${lapNum} 完了!`, center, 100);

  c.fillStyle = '#fff';
  c.font = `${small ? 24 : 18}px Arial`;
  c.fillText(`${playerName} - カードを1枚選んでください`, center, 140);

  c.fillStyle = timerColor;
  c.font = `bold ${small ? 24 : 20}px Arial`;
  c.fillText(timerText, center, 175);
};

/** T-104: ドラフトカード選択UI描画 */
export const drawDraftUI = (
  c: CanvasRenderingContext2D,
  cards: Card[],
  selectedIndex: number,
  timer: number,
  maxTimer: number,
  playerName: string,
  lapNum: number,
  confirmed: boolean,
  animProgress: number, // 0〜1 登場アニメーション進行度
  layout: DraftLayout = WIDE_DRAFT,
) => {
  const { WIDTH: width, HEIGHT: height } = CANVAS;

  // 半透明オーバーレイ
  c.fillStyle = 'rgba(0,0,0,0.7)';
  c.fillRect(0, 0, width, height);

  drawDraftHeading(c, layout, playerName, lapNum, timer, maxTimer);

  // カード描画
  cards.forEach((card, i) => {
    const { x, y: top } = getDraftCardPosition(layout, i, cards.length);
    const isSelected = i === selectedIndex;

    // 登場アニメーション（下からスライドイン）
    const cardAnim = Math.min(1, animProgress * 3 - i * 0.3);
    const animOffset = cardAnim > 0 ? (1 - easeOutBack(Math.min(1, cardAnim))) * 100 : 100;
    const y = top + animOffset + (isSelected && !confirmed ? -8 : 0);
    const alpha = cardAnim > 0 ? Math.min(1, cardAnim) : 0;

    if (alpha <= 0) return;

    renderDraftCard(c, card, x, y, layout, isSelected, confirmed, alpha);
  });

  c.globalAlpha = 1;

  // 操作説明（縦持ちは場所が無く、キーボードも使わないので省く）
  if (!confirmed && layout.direction === 'columns') {
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.font = `${layout === WIDE_DRAFT ? 14 : 20}px Arial`;
    c.textAlign = 'center';
    c.fillText('← →キーで選択    Enter/Spaceで決定    カードをタップして決定', width / 2, height - 50);
  }
};

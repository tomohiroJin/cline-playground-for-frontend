// Canvas への描画関数（コース・車・エフェクト・カード選択）

import type { Point, Checkpoint } from '../../domain/shared/types';
import type { StartLine } from '../../domain/track/types';
import type { Player, HeatState } from '../../domain/player/types';
import type { Particle, Spark, Confetti, Decoration } from '../../domain/effect/types';
import type { Card } from '../../domain/card/types';
import type { HighlightEvent, HighlightType } from '../../domain/highlight/types';
import { CANVAS, COLORS, RENDER } from './constants';
import { getDraftCardPosition, WIDE_DRAFT, type DraftLayout } from './draft-layout';
import { GAME } from '../../domain/race/constants';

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

const fillCircle = (c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) => {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};

const fillEllipse = (
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  col: string
) => {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
};

const fillRect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

const fillTriangle = (c: CanvasRenderingContext2D, pts: number[], col: string) => {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  c.lineTo(pts[2], pts[3]);
  c.lineTo(pts[4], pts[5]);
  c.fill();
};

export const drawBackground = (c: CanvasRenderingContext2D, course: { bg: string; ground: string }) => {
  const { WIDTH: width, HEIGHT: height } = CANVAS;
  c.fillStyle = course.bg;
  c.fillRect(0, 0, width, height);
  c.fillStyle = course.ground;
  for (let i = 0; i < 150; i++) {
    c.beginPath();
    c.arc((i * 137) % width, (i * 97) % height, 2, 0, Math.PI * 2);
    c.fill();
  }
};

export const drawTrack = (c: CanvasRenderingContext2D, pts: Point[]) => {
  if (pts.length < 2) return;
  const trackWidth = GAME.TRACK_WIDTH;
  const path = () => {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    pts.forEach(p => c.lineTo(p.x, p.y));
    c.closePath();
  };
  c.lineCap = c.lineJoin = 'round';
  [
    [trackWidth * 2 + 16, '#c00', []],
    [trackWidth * 2 + 16, '#fff', [20, 20]],
    [trackWidth * 2, '#3a3a3a', []],
    [trackWidth * 2 - 15, '#505050', []],
    [3, '#fff', [30, 20]],
  ].forEach(([w, col, dash]) => {
    c.lineWidth = w as number;
    c.strokeStyle = col as string;
    c.setLineDash(dash as number[]);
    path();
    c.stroke();
  });
  c.setLineDash([]);
};

export const drawStartLine = (c: CanvasRenderingContext2D, sl: StartLine) => {
  const { width, squares } = RENDER.startLine;
  c.save();
  c.translate(sl.cx, sl.cy);
  c.rotate(Math.atan2(sl.py, sl.px));
  const sq = sl.len / squares;
  for (let i = 0; i < squares; i++) {
    for (let j = 0; j < 2; j++) {
      c.fillStyle = (i + j) % 2 ? '#000' : '#fff';
      c.fillRect(-sl.len / 2 + i * sq, -width / 2 + j * 6, sq, 6);
    }
  }
  c.restore();
};

export const drawCheckpoints = (c: CanvasRenderingContext2D, coords: Checkpoint[]) => {
  const radius = GAME.CHECKPOINT_RADIUS;

  coords.forEach((cp, i) => {
    if (i === 0) return;

    c.globalAlpha = 0.3;
    c.strokeStyle = '#ffff00';
    c.lineWidth = 2;
    c.setLineDash([8, 8]);
    c.beginPath();
    c.arc(cp.x, cp.y, radius, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    c.globalAlpha = 0.7;
    c.font = '20px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('🚩', cp.x, cp.y);

    c.globalAlpha = 1;
    c.textBaseline = 'alphabetic';
  });
};

export const drawKart = (c: CanvasRenderingContext2D, p: Player) => {
  c.save();
  c.translate(p.x, p.y);
  c.rotate(p.angle + Math.PI / 2);
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.beginPath();
  c.ellipse(3, 3, 12, 8, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = p.color;
  c.beginPath();
  c.roundRect(-10, -15, 20, 30, 4);
  c.fill();
  c.strokeStyle = '#fff';
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = '#FFE4C4';
  c.beginPath();
  c.arc(0, -3, 6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = p.color;
  c.beginPath();
  c.arc(0, -6, 5, Math.PI, 0);
  c.fill();
  c.fillStyle = '#111';
  [
    [-11, -10],
    [11, -10],
    [-11, 10],
    [11, 10],
  ].forEach(([x, y]) => c.fillRect(x - 3, y - 5, 6, 10));
  c.restore();
  c.fillStyle = '#fff';
  c.strokeStyle = p.color;
  c.lineWidth = 3;
  c.font = 'bold 14px Arial';
  c.textAlign = 'center';
  c.strokeText(p.name, p.x, p.y - 28);
  c.fillText(p.name, p.x, p.y - 28);
};

export const drawParticles = (c: CanvasRenderingContext2D, parts: Particle[], sparks: Spark[]) => {
  parts.forEach(p => {
    c.globalAlpha = p.life;
    c.fillStyle = p.color;
    c.beginPath();
    c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    c.fill();
  });
  sparks.forEach(p => {
    c.globalAlpha = p.life;
    c.strokeStyle = p.color;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(p.x + p.vx * 3, p.y + p.vy * 3);
    c.stroke();
  });
  c.globalAlpha = 1;
};

export const drawConfetti = (c: CanvasRenderingContext2D, items: Confetti[]) =>
  items.forEach(i => {
    c.save();
    c.translate(i.x, i.y);
    c.rotate((i.rot * Math.PI) / 180);
    c.fillStyle = i.color;
    c.fillRect(-i.size / 2, -i.size / 4, i.size, i.size / 2);
    c.restore();
  });

/** HEAT ゲージバー描画 */
export const drawHeatGauge = (c: CanvasRenderingContext2D, heat: HeatState, x: number, y: number) => {
  const barW = 80;
  const barH = 8;

  // 背景
  c.fillStyle = 'rgba(0,0,0,0.5)';
  c.fillRect(x, y, barW, barH);

  // ゲージ色（青→黄→赤）
  let color: string;
  if (heat.gauge <= 0.3) {
    color = '#3b82f6'; // 青
  } else if (heat.gauge <= 0.7) {
    color = '#eab308'; // 黄
  } else {
    color = '#ef4444'; // 赤
  }

  // MAX到達時の白点滅
  if (heat.gauge >= 1.0 || heat.boostRemaining > 0) {
    color = Math.floor(Date.now() / 100) % 2 === 0 ? '#fff' : '#ef4444';
  }

  // ゲージバー
  const fillW = barW * heat.gauge;
  c.fillStyle = color;
  c.fillRect(x, y, fillW, barH);

  // 枠線
  c.strokeStyle = '#fff';
  c.lineWidth = 1;
  c.strokeRect(x, y, barW, barH);

  // ブースト中のエフェクト
  if (heat.boostRemaining > 0) {
    c.fillStyle = '#fff';
    c.font = 'bold 10px Arial';
    c.textAlign = 'center';
    c.fillText('BOOST!', x + barW / 2, y - 4);
  }
};

/** ドリフトインジケータ描画 */
export const drawDriftIndicator = (c: CanvasRenderingContext2D, p: Player) => {
  if (!p.drift.active) return;
  c.save();
  c.fillStyle = '#ff8c00';
  c.font = 'bold 12px Arial';
  c.textAlign = 'center';
  c.fillText('DRIFT!', p.x, p.y + 25);
  c.restore();
};

export const drawFireworks = (c: CanvasRenderingContext2D, time: number) => {
  [
    [200, 200, 0],
    [700, 150, 500],
    [450, 250, 1000],
  ].forEach(([x, y, d]) => {
    const t = (time + d) % 2000;
    if (t < 800) {
      const p = t / 800,
        r = p * 60;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        c.fillStyle = COLORS.firework[i % 5];
        c.globalAlpha = 1 - p;
        c.beginPath();
        c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 4 * (1 - p) + 2, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }
  });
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

/** T-111: ハイライト通知バナー描画（右上に小さく半透明表示） */
export const drawHighlightBanner = (
  c: CanvasRenderingContext2D,
  event: HighlightEvent & { displayTime: number },
  colors: Record<HighlightType, string>,
  index: number
) => {
  const { WIDTH: width } = CANVAS;
  const displayDuration = 1200; // 1.2秒
  const fadeTime = 200; // 0.2秒

  const elapsed = event.displayTime;
  let alpha = 0.6; // 半透明ベース
  if (elapsed < fadeTime) {
    alpha = (elapsed / fadeTime) * 0.6; // フェードイン
  } else if (elapsed > displayDuration - fadeTime) {
    alpha = ((displayDuration - elapsed) / fadeTime) * 0.6; // フェードアウト
  }
  if (alpha <= 0) return;

  c.globalAlpha = alpha;

  const bgColor = colors[event.type] || '#333';
  const isLight = event.type === 'photo_finish' || event.type === 'near_miss';

  // バナー背景（画面右上端に配置、コンパクト表示）
  const bannerW = 180;
  const bannerH = 24;
  const bannerX = width - bannerW - 8;
  const bannerY = 8 + index * 30;

  c.fillStyle = bgColor;
  c.beginPath();
  c.roundRect(bannerX, bannerY, bannerW, bannerH, 6);
  c.fill();

  // テキスト
  c.fillStyle = isLight ? '#000' : '#fff';
  c.font = 'bold 12px Arial';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(event.message, bannerX + bannerW / 2, bannerY + bannerH / 2);

  c.globalAlpha = 1;
  c.textBaseline = 'alphabetic';
};

/** コース環境ビジュアルエフェクト描画 */
export const drawCourseEffect = (c: CanvasRenderingContext2D, effect: string, time: number) => {
  const { WIDTH: width, HEIGHT: height } = CANVAS;

  switch (effect) {
    case 'rain': {
      // 雨パーティクル
      c.globalAlpha = 0.4;
      c.fillStyle = '#c0d8ff';
      for (let i = 0; i < 40; i++) {
        const x = ((i * 47 + time * 0.3) % width);
        const y = ((i * 31 + time * 0.8) % height);
        c.fillRect(x, y, 1.5, 8);
      }
      c.globalAlpha = 1;
      break;
    }
    case 'leaves': {
      // 落ち葉パーティクル
      c.globalAlpha = 0.5;
      for (let i = 0; i < 15; i++) {
        const x = ((i * 67 + time * 0.1) % width);
        const y = ((i * 43 + time * 0.15) % height);
        const color = i % 2 === 0 ? '#8B4513' : '#D2691E';
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x, y, 4, 2.5, (time * 0.01 + i) % (Math.PI * 2), 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      break;
    }
    case 'snow': {
      // 雪パーティクル（強化版）
      c.globalAlpha = 0.7;
      c.fillStyle = '#fff';
      for (let i = 0; i < 50; i++) {
        const x = ((i * 53 + time * 0.05 + Math.sin(i + time * 0.002) * 20) % width);
        const y = ((i * 37 + time * 0.2) % height);
        const r = 1.5 + (i % 3);
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      break;
    }
    case 'vignette': {
      // ビネットエフェクト（画面端を暗く）
      const gradient = c.createRadialGradient(
        width / 2, height / 2, Math.min(width, height) * 0.25,
        width / 2, height / 2, Math.min(width, height) * 0.6
      );
      gradient.addColorStop(0, 'rgba(0,0,0,0)');
      gradient.addColorStop(1, 'rgba(0,0,0,0.7)');
      c.fillStyle = gradient;
      c.fillRect(0, 0, width, height);
      break;
    }
  }
};

// デコレーション描画関数
const DECO_RENDERERS: Record<
  string,
  ((c: CanvasRenderingContext2D, x: number, y: number) => void)[]
> = {
  forest: [
    (c, x, y) => {
      fillCircle(c, x, y, 15, '#0a5f0a');
      fillRect(c, x - 3, y + 8, 6, 10, '#4a2800');
    },
    (c, x, y) => {
      fillTriangle(c, [x, y - 20, x - 12, y + 10, x + 12, y + 10], '#2d5a1d');
      fillRect(c, x - 2, y + 10, 4, 8, '#4a2800');
    },
    (c, x, y) => fillEllipse(c, x, y, 8, 5, '#654321'),
  ],
  city: [
    (c, x, y) => {
      fillRect(c, x - 12, y - 25, 24, 35, '#555');
      for (let i = 0; i < 6; i++)
        fillRect(c, x - 8 + (i % 2) * 12, y - 20 + Math.floor(i / 2) * 10, 5, 6, '#ff0');
    },
    (c, x, y) => {
      fillRect(c, x - 8, y - 35, 16, 45, '#444');
      for (let i = 0; i < 4; i++) fillRect(c, x - 5, y - 30 + i * 10, 10, 5, '#0ff');
    },
    (c, x, y) => {
      fillRect(c, x - 2, y - 25, 4, 30, '#333');
      fillCircle(c, x, y - 27, 5, '#ff0');
    },
  ],
  mountain: [
    (c, x, y) => fillEllipse(c, x, y, 14, 9, '#666'),
    (c, x, y) => {
      fillEllipse(c, x, y, 10, 6, '#f40');
      fillEllipse(c, x, y, 5, 3, '#f80');
    },
    (c, x, y) => {
      fillTriangle(c, [x, y - 18, x - 15, y + 8, x + 15, y + 8], '#5a4a3a');
      fillTriangle(c, [x, y - 18, x - 5, y - 10, x + 5, y - 10], '#fff');
    },
  ],
  beach: [
    (c, x, y) => {
      fillEllipse(c, x, y, 18, 10, '#2196F3');
      fillEllipse(c, x, y - 3, 8, 4, '#fff');
    },
    (c, x, y) => {
      fillRect(c, x - 2, y - 20, 4, 25, '#8B4513');
      fillCircle(c, x + 8, y - 18, 10, '#228B22');
    },
    (c, x, y) => fillEllipse(c, x, y, 10, 6, '#f4a460'),
  ],
  night: [
    (c, x, y) => {
      fillCircle(c, x, y, 2, '#ffeb3b');
      fillCircle(c, x, y, 6, 'rgba(255,235,59,0.15)');
    },
    (c, x, y) => {
      fillRect(c, x - 10, y - 20, 20, 30, '#333');
      fillRect(c, x - 7, y - 15, 6, 8, '#0ff');
      fillRect(c, x + 1, y - 15, 6, 8, '#0ff');
      fillRect(c, x - 7, y - 2, 14, 6, '#f0f');
    },
    (c, x, y) => {
      fillRect(c, x - 1, y - 18, 2, 20, '#444');
      fillCircle(c, x, y - 20, 4, '#f0f');
    },
  ],
  snow: [
    (c, x, y) => {
      fillCircle(c, x, y + 5, 10, '#fff');
      fillCircle(c, x, y - 5, 7, '#fff');
      fillCircle(c, x, y - 13, 5, '#fff');
      fillCircle(c, x - 2, y - 14, 1.5, '#333');
      fillCircle(c, x + 2, y - 14, 1.5, '#333');
      fillTriangle(c, [x, y - 12, x + 4, y - 11, x, y - 10], '#f60');
    },
    (c, x, y) => {
      fillTriangle(c, [x, y - 22, x - 12, y + 10, x + 12, y + 10], '#1a5c1a');
      fillEllipse(c, x - 5, y - 8, 4, 2, '#fff');
      fillEllipse(c, x + 6, y, 5, 2, '#fff');
    },
    (c, x, y) => fillEllipse(c, x, y, 15, 8, '#a0c4e8'),
  ],
};

export const drawDecos = (
  c: CanvasRenderingContext2D,
  decos: Decoration[],
  type: string
) => {
  const fns = DECO_RENDERERS[type];
  if (fns) decos.forEach(d => fns[d.variant % 3]?.(c, d.x, d.y));
};

/**
 * パックの描画（軌跡・スピードライン・本体）
 */
import { magnitude } from '../../../../shared/utils/math-utils';
import { CONSTANTS, type GameConstants } from '../../domain/constants';
import type { Puck } from '../../domain/types';
import {
  darkenColor,
  getPuckColorBySpeed,
  getTrailLengthBySpeed,
  SPEED_FAST,
  SPEED_NORMAL,
} from './renderer-utils';

/** パックトレイル（速度対応） */
export const drawPuckTrail = (ctx: CanvasRenderingContext2D, puck: Puck, consts: GameConstants = CONSTANTS): void => {
  const { PUCK: BR } = consts.SIZES;
  if (!puck.trail || puck.trail.length === 0 || !puck.visible) return;

  const speed = magnitude(puck.vx, puck.vy);
  const puckColor = getPuckColorBySpeed(speed);
  const maxTrailLen = getTrailLengthBySpeed(speed);
  const trailPoints = puck.trail.slice(-maxTrailLen);

  for (let i = 0; i < trailPoints.length; i++) {
    const t = trailPoints[i];
    const ratio = (i + 1) / trailPoints.length;
    const alpha = ratio * (speed > SPEED_NORMAL ? 0.5 : 0.3);
    const size = BR * ratio * (speed > SPEED_FAST ? 1.0 : 0.8);
    ctx.beginPath();
    ctx.arc(t.x, t.y, size, 0, Math.PI * 2);
    ctx.fillStyle = puckColor.replace('#', '');
    // 色をrgba変換
    const r = parseInt(puckColor.slice(1, 3), 16);
    const g = parseInt(puckColor.slice(3, 5), 16);
    const b = parseInt(puckColor.slice(5, 7), 16);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    ctx.fill();
  }
};

/** スピードライン描画（超高速時） */
export const drawSpeedLines = (ctx: CanvasRenderingContext2D, puck: Puck): void => {
  const speed = magnitude(puck.vx, puck.vy);
  if (speed <= SPEED_FAST || !puck.visible) return;

  ctx.save();
  const angle = Math.atan2(puck.vy, puck.vx);
  const lineCount = 5;
  for (let i = 0; i < lineCount; i++) {
    const offset = (i - lineCount / 2) * 8;
    const startX = puck.x - Math.cos(angle) * 30 + Math.sin(angle) * offset;
    const startY = puck.y - Math.sin(angle) * 30 - Math.cos(angle) * offset;
    const endX = startX - Math.cos(angle) * 20;
    const endY = startY - Math.sin(angle) * 20;

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.strokeStyle = `rgba(255, 68, 68, ${0.3 + Math.random() * 0.3})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
};

/** パック金属質感描画（US-1.3） */
export const drawPuck = (ctx: CanvasRenderingContext2D, puck: Puck, consts: GameConstants = CONSTANTS): void => {
  if (!puck.visible) return;
  const r = consts.SIZES.PUCK;
  const speed = magnitude(puck.vx, puck.vy);
  const color = getPuckColorBySpeed(speed);

  drawPuckTrail(ctx, puck, consts);
  drawSpeedLines(ctx, puck);

  // 1. ドロップシャドウ
  ctx.beginPath();
  ctx.ellipse(puck.x + 1, puck.y + 2, r * 0.85, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fill();

  // 2. 本体（メタリックグラデーション）
  const baseColor = color === '#ffffff' ? '#cccccc' : color;
  const darkBaseColor = color === '#ffffff' ? '#999999' : color;
  const metalGrad = ctx.createRadialGradient(
    puck.x - r * 0.2, puck.y - r * 0.2, r * 0.05,
    puck.x, puck.y, r
  );
  metalGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  metalGrad.addColorStop(0.3, color);
  metalGrad.addColorStop(0.8, darkenColor(baseColor, 30));
  metalGrad.addColorStop(1, darkenColor(darkBaseColor, 60));

  // 速度グロー
  if (speed > SPEED_NORMAL) {
    ctx.shadowColor = color;
    ctx.shadowBlur = speed > SPEED_FAST ? 25 : 12;
  }

  ctx.beginPath();
  ctx.arc(puck.x, puck.y, r, 0, Math.PI * 2);
  ctx.fillStyle = metalGrad;
  ctx.fill();
  ctx.shadowBlur = 0;

  // 3. エッジリング
  ctx.strokeStyle = 'rgba(200, 200, 200, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 4. ハイライト
  ctx.beginPath();
  ctx.arc(puck.x - r * 0.25, puck.y - r * 0.25, r * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fill();
};

/**
 * 調査地点と、警報で現れた敵の印の描画
 */
import { GAME_BALANCE } from '../../../domain/config/game-balance';
import { SurveyPoint, SurveyState } from '../../../domain/types/survey';
import { drawHalo } from '../../effects/lighting';
import { HUD } from '../../hud-theme';
import { getGlowSprite } from '../../sprites/sprite-sculptor';
import { STELE_ACTIVE_SPRITE, STELE_DONE_SPRITE } from '../../sprites/survey-sprites';
import type { FrameContext } from './render-context';

const SIGNAL_RGB = [124, 232, 214] as const;

/** 灯りを掛けた後に重ねる、石碑の光・進み具合・見出し */
const drawSteleGlow = ({ ctx, tileSize, spriteScale, spriteRenderer, now, toScreenPosition }: FrameContext, point: SurveyPoint): void => {
  const { x, y } = toScreenPosition(point);
  const glow = getGlowSprite(STELE_ACTIVE_SPRITE);
  const corner = tileSize / 2;
  if (glow) spriteRenderer.drawSprite(ctx, glow, Math.round(x - corner), Math.round(y - corner), spriteScale);
  drawHalo(ctx, x, y - tileSize * 0.15, tileSize * 0.9, SIGNAL_RGB, 0.32 + Math.sin(now / 350) * 0.08);

  ctx.save();
  ctx.lineWidth = Math.max(2, tileSize / 16);
  ctx.strokeStyle = 'rgba(124, 232, 214, 0.4)';
  ctx.beginPath();
  ctx.arc(x, y, tileSize * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  if (point.progress > 0) {
    ctx.strokeStyle = HUD.lamp;
    ctx.beginPath();
    ctx.arc(x, y, tileSize * 0.62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * point.progress);
    ctx.stroke();
  }
  ctx.font = `bold ${Math.max(11, Math.round(tileSize * 0.24))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.lineWidth = 3;
  ctx.fillStyle = point.progress > 0 ? HUD.lamp : HUD.signal;
  const label = point.progress > 0 ? `${Math.round(point.progress * 100)}%` : '調査';
  ctx.strokeText(label, x, y - tileSize * 0.68);
  ctx.fillText(label, x, y - tileSize * 0.68);
  ctx.restore();
};

const drawPoint = (frame: FrameContext, point: SurveyPoint): void => {
  const { ctx, tileSize, spriteScale, spriteRenderer, toScreenPosition, glowQueue } = frame;
  const { x, y } = toScreenPosition(point);
  const isDone = point.state === SurveyState.DONE;
  spriteRenderer.drawSprite(
    ctx, isDone ? STELE_DONE_SPRITE : STELE_ACTIVE_SPRITE,
    Math.round(x - tileSize / 2), Math.round(y - tileSize / 2), spriteScale, { outline: true }
  );
  if (!isDone) glowQueue.push(() => drawSteleGlow(frame, point));
};

/** 警報で現れた敵の足元に、動き出すまで縮む輪を出す */
const drawArrivals = ({ ctx, enemies, tileSize, now, toScreenPosition }: FrameContext): void => {
  const delay = GAME_BALANCE.survey.reinforcementDelayMs;
  ctx.save();
  ctx.strokeStyle = HUD.danger;
  ctx.lineWidth = Math.max(2, tileSize / 16);
  for (const enemy of enemies) {
    const elapsed = now - (enemy.appearedAt ?? -Infinity);
    if (elapsed < 0 || elapsed >= delay) continue;
    const { x, y } = toScreenPosition(enemy);
    ctx.globalAlpha = 1 - elapsed / delay * 0.6;
    ctx.beginPath();
    ctx.arc(x, y, tileSize * (1.1 - 0.6 * (elapsed / delay)), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
};

export function drawSurveyPoints(frame: FrameContext): void {
  for (const point of frame.surveyPoints ?? []) drawPoint(frame, point);
  frame.glowQueue.push(() => drawArrivals(frame));
}

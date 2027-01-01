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

/** まねた光が途切れる周期と、途切れている長さ（ms） */
const DECOY_PERIOD_MS = 2400;
const DECOY_GAP_MS = 500;

/** 偽の地点の光が、いま途切れているか（本物の光は途切れない） */
export const isDecoyDark = (point: SurveyPoint, now: number): boolean =>
  point.isDecoy === true && now % DECOY_PERIOD_MS < DECOY_GAP_MS;

/** 塞がった道のひび。石の間から光が漏れ、ふつうの壁ではないと分かる */
const drawSeal = ({ ctx, tileSize, now, toScreenPosition }: FrameContext, { seal }: SurveyPoint): void => {
  if (!seal) return;
  ctx.save();
  ctx.lineWidth = Math.max(2, tileSize / 20);
  // 開く直前は、点滅で知らせる
  const isOpening = seal.until - now < 1500 && Math.floor(now / 150) % 2 === 0;
  ctx.strokeStyle = HUD.danger;
  ctx.globalAlpha = isOpening ? 0.25 : 0.65 + Math.sin(now / 250) * 0.2;
  const half = tileSize / 2;
  for (const tile of seal.tiles) {
    const { x, y } = toScreenPosition(tile);
    ctx.beginPath();
    ctx.moveTo(x - half * 0.7, y - half * 0.8);
    ctx.lineTo(x - half * 0.1, y - half * 0.2);
    ctx.lineTo(x - half * 0.35, y + half * 0.25);
    ctx.lineTo(x + half * 0.5, y + half * 0.85);
    ctx.moveTo(x - half * 0.1, y - half * 0.2);
    ctx.lineTo(x + half * 0.7, y - half * 0.45);
    ctx.stroke();
  }
  ctx.restore();
};

const drawPoint = (frame: FrameContext, point: SurveyPoint): void => {
  const { ctx, tileSize, spriteScale, spriteRenderer, toScreenPosition, glowQueue } = frame;
  const { x, y } = toScreenPosition(point);
  const isDone = point.state === SurveyState.DONE;
  const isLit = !isDone && !isDecoyDark(point, frame.now);
  spriteRenderer.drawSprite(
    ctx, isLit ? STELE_ACTIVE_SPRITE : STELE_DONE_SPRITE,
    Math.round(x - tileSize / 2), Math.round(y - tileSize / 2), spriteScale, { outline: true }
  );
  if (isLit) glowQueue.push(() => drawSteleGlow(frame, point));
  if (point.seal) glowQueue.push(() => drawSeal(frame, point));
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

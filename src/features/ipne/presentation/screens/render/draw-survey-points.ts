/**
 * 調査地点と、警報で現れた敵の印の描画
 */
import { GAME_BALANCE } from '../../../domain/config/game-balance';
import { SurveyPoint, SurveyState } from '../../../domain/types/survey';
import type { FrameContext } from './render-context';

const COLORS = { active: '#22d3ee', done: '#64748b', alarm: '#f87171' } as const;

const drawPoint = ({ ctx, tileSize, now, toScreenPosition }: FrameContext, point: SurveyPoint): void => {
  const { x, y } = toScreenPosition(point);
  const isDone = point.state === SurveyState.DONE;
  const pulse = isDone ? 0 : Math.sin(now / 350) * 0.05;
  ctx.save();
  ctx.strokeStyle = isDone ? COLORS.done : COLORS.active;
  ctx.fillStyle = isDone ? 'rgba(71, 85, 105, 0.35)' : 'rgba(34, 211, 238, 0.18)';
  ctx.lineWidth = Math.max(2, tileSize / 18);
  // 刻まれた円と、中央の石碑
  ctx.beginPath();
  ctx.arc(x, y, tileSize * (0.42 + pulse), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isDone ? '#475569' : '#a5f3fc';
  ctx.fillRect(x - tileSize * 0.1, y - tileSize * 0.22, tileSize * 0.2, tileSize * 0.4);
  if (!isDone) {
    drawProgress(ctx, x, y, tileSize, point.progress);
    ctx.font = `bold ${Math.max(10, Math.round(tileSize * 0.28))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 3;
    const label = point.progress > 0 ? `${Math.round(point.progress * 100)}%` : '調査';
    ctx.strokeText(label, x, y - tileSize * 0.5);
    ctx.fillText(label, x, y - tileSize * 0.5);
  }
  ctx.restore();
};

const drawProgress = (ctx: CanvasRenderingContext2D, x: number, y: number, tileSize: number, progress: number): void => {
  if (progress <= 0) return;
  ctx.strokeStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(x, y, tileSize * 0.48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  ctx.stroke();
};

/** 警報で現れた敵の足元に、動き出すまで縮む輪を出す */
const drawArrivals = ({ ctx, enemies, tileSize, now, toScreenPosition }: FrameContext): void => {
  const delay = GAME_BALANCE.survey.reinforcementDelayMs;
  ctx.save();
  ctx.strokeStyle = COLORS.alarm;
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
  drawArrivals(frame);
}

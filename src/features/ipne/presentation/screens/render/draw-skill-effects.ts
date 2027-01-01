/**
 * 回避・見切り・職業技の見た目
 */
import { GAME_BALANCE } from '../../../domain/config/game-balance';
import { getFocusDuration } from '../../../domain/services/dash-service';
import { SkillEffect, SkillKind } from '../../../domain/types/skill';
import type { FrameContext } from './render-context';

/** 旋風斬り: 外へ広がる円 */
const drawWhirlwind = ({ ctx, tileSize, toScreenPosition }: FrameContext, { to }: SkillEffect, progress: number): void => {
  const { x, y } = toScreenPosition(to);
  const radius = tileSize * (0.6 + 1.9 * progress);
  for (const start of [0, Math.PI * 2 / 3, Math.PI * 4 / 3]) {
    ctx.beginPath();
    ctx.arc(x, y, radius, start + progress * 5, start + progress * 5 + 1.5);
    ctx.stroke();
  }
};

/** 影走り: 駆け抜けた線 */
const drawShadowRun = ({ ctx, toScreenPosition }: FrameContext, { from, to, tiles }: SkillEffect): void => {
  const start = toScreenPosition(from);
  const end = toScreenPosition(tiles[tiles.length - 1] ?? to);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
};

const drawSkill = (frame: FrameContext, effect: SkillEffect): void => {
  const { ctx, tileSize, now, toScreenPosition } = frame;
  const progress = (now - effect.startedAt) / (effect.until - effect.startedAt);
  if (progress < 0 || progress >= 1) return;
  const isWhirlwind = effect.kind === SkillKind.WHIRLWIND;
  ctx.save();
  ctx.globalAlpha = 1 - progress;
  ctx.shadowColor = isWhirlwind ? '#ffb562' : '#a78bfa';
  ctx.shadowBlur = tileSize * 0.4;
  // 当たったマスを淡く示す
  ctx.fillStyle = isWhirlwind ? 'rgba(251, 191, 36, 0.3)' : 'rgba(167, 139, 250, 0.35)';
  for (const tile of effect.tiles) {
    const { x, y } = toScreenPosition(tile);
    ctx.fillRect(x - tileSize / 2, y - tileSize / 2, tileSize, tileSize);
  }
  ctx.strokeStyle = isWhirlwind ? '#fde68a' : '#ddd6fe';
  ctx.lineWidth = Math.max(3, tileSize / 7);
  ctx.lineCap = 'round';
  if (isWhirlwind) drawWhirlwind(frame, effect, progress);
  else drawShadowRun(frame, effect);
  ctx.restore();
};

/** 見切りの後、攻撃が強い間だけ、自分を囲む輪が縮んでいく */
const drawFocus = ({ ctx, player, playerScreen: { x, y }, tileSize, now }: FrameContext): void => {
  const rest = (player.focusUntil - now) / getFocusDuration(player);
  if (rest <= 0) return;
  ctx.save();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(2, tileSize / 14);
  ctx.beginPath();
  ctx.arc(x, y, tileSize * 0.6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, rest));
  ctx.stroke();
  ctx.restore();
};

/** 回避の間、来た方向へ残る風の筋 */
const drawDashTrail = ({ ctx, player, playerScreen, tileSize, now, visualPositionsRef, toScreenPosition }: FrameContext): void => {
  if (now >= player.dashUntil) return;
  const from = visualPositionsRef.current.getRecentTransition('player', now)?.from;
  if (!from) return;
  const start = toScreenPosition(from);
  ctx.save();
  ctx.globalAlpha = Math.max(0, (player.dashUntil - now) / GAME_BALANCE.dash.durationMs) * 0.6;
  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = tileSize * 0.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(playerScreen.x, playerScreen.y);
  ctx.stroke();
  ctx.restore();
};

export function drawSkillEffects(frame: FrameContext): void {
  drawDashTrail(frame);
  // 暗がりに沈まないよう、灯りを掛けた後に重ねる
  frame.glowQueue.push(() => {
    drawFocus(frame);
    if (frame.skillEffect) drawSkill(frame, frame.skillEffect);
  });
}

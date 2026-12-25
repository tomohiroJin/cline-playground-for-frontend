/**
 * 試合を盛り上げる演出の描画（ゴール・セリフ・破片・衝撃波・フィーバー・コンボ）
 */
import { CONSTANTS, type GameConstants } from '../../domain/constants';
import type { ComboState, GoalEffect, HitStopState, Particle } from '../../domain/types';
import { AH_STRINGS } from '../i18n-strings';
import { FONT_STACK_BODY, FONT_STACK_HEADING } from './canvas-fonts';
import { getDrawScale } from './renderer-utils';

/** セリフの吹き出しが消えるまでの時間（ms） */
const REACTION_DURATION = 1500;

export const drawGoalEffect = (
  ctx: CanvasRenderingContext2D, effect: GoalEffect | null, now: number, consts: GameConstants = CONSTANTS
): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  if (!effect) return;
  const elapsed = now - effect.time;
  if (elapsed >= consts.TIMING.GOAL_EFFECT) return;
  const isPlayerGoal = effect.scorer === 'cpu';
  const alpha = Math.max(0, 0.5 - elapsed / 1000);
  ctx.fillStyle = isPlayerGoal ? `rgba(0,255,255,${alpha})` : `rgba(255,0,0,${alpha})`;
  ctx.fillRect(0, 0, W, H);
  const s = getDrawScale(consts);
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(36 * s)}px ${FONT_STACK_BODY}`;
  const textY = H / 2 + Math.sin(elapsed * 0.01) * Math.round(10 * s);
  ctx.fillStyle = isPlayerGoal ? '#00ffff' : '#ff4444';
  ctx.shadowColor = isPlayerGoal ? '#00ffff' : '#ff0000';
  ctx.shadowBlur = Math.round(20 * s);
  ctx.fillText(isPlayerGoal ? AH_STRINGS.common.goal : AH_STRINGS.game.lose, W / 2, textY);
  ctx.font = `bold ${Math.round(20 * s)}px ${FONT_STACK_BODY}`;
  ctx.fillText(isPlayerGoal ? AH_STRINGS.game.goalBonus : AH_STRINGS.game.goalPenalty, W / 2, textY + Math.round(40 * s));
  ctx.shadowBlur = 0;
};

/** ゴール時のセリフの吹き出し（US-2.1）。1.5秒かけて薄くなる */
export const drawReaction = (
  ctx: CanvasRenderingContext2D,
  text: string,
  side: 'player' | 'cpu',
  elapsed: number,
  consts: GameConstants = CONSTANTS
): void => {
  const alpha = 1 - elapsed / REACTION_DURATION;
  if (alpha <= 0) return;

  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const s = getDrawScale(consts);
  const y = side === 'cpu' ? H * 0.15 : H * 0.85;

  ctx.save();
  ctx.globalAlpha = alpha;
  // スマホ幅でも読める大きさ
  ctx.font = `bold ${Math.round(20 * s)}px ${FONT_STACK_BODY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 画面の右寄りに置き、長いセリフは枠に収まるところまで左へ寄せる
  const margin = Math.round(8 * s);
  const padding = Math.round(12 * s);
  const textWidth = Math.min(ctx.measureText(text).width, W - (margin + padding) * 2);
  const width = textWidth + padding * 2;
  const height = Math.round(40 * s);
  const x = Math.min(W * 0.7, W - margin - width / 2);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y, textWidth);
  ctx.restore();
};

/** ビネット効果描画（US-1.5: ゴールスローモーション演出） */
export const drawVignette = (ctx: CanvasRenderingContext2D, consts: GameConstants = CONSTANTS, intensity = 0.5): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.8);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, `rgba(0, 0, 0, ${intensity})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
};

/** ゴールパーティクル描画 */
export const drawParticles = (ctx: CanvasRenderingContext2D, particles: Particle[]): void => {
  if (particles.length === 0) return;
  for (const p of particles) {
    const alpha = p.life / p.maxLife;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fillStyle = p.color.replace(')', `, ${alpha})`).replace('rgb(', 'rgba(');
    ctx.fill();
  }
};

/** 衝撃波描画（US-1.4: ヒットストップ演出） */
export const drawShockwave = (ctx: CanvasRenderingContext2D, hitStop: HitStopState): void => {
  if (!hitStop.active) return;
  const { impactX, impactY, shockwaveRadius, shockwaveMaxRadius } = hitStop;
  const alpha = 1 - shockwaveRadius / shockwaveMaxRadius;

  ctx.beginPath();
  ctx.arc(impactX, impactY, shockwaveRadius, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.7})`;
  ctx.lineWidth = 3;
  ctx.stroke();

  // 内側の薄い円
  ctx.beginPath();
  ctx.arc(impactX, impactY, shockwaveRadius * 0.6, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255, 200, 100, ${alpha * 0.4})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
};

export const drawFeverEffect = (ctx: CanvasRenderingContext2D, active: boolean, now: number, consts: GameConstants = CONSTANTS): void => {
  if (!active) return;
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const hue = (now * 0.1) % 360;
  ctx.fillStyle = `hsla(${hue}, 100%, 50%, 0.05)`;
  ctx.fillRect(0, 0, W, H);
  const s = getDrawScale(consts);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(24 * s)}px ${FONT_STACK_HEADING}`;
  const textHue = (now * 0.2) % 360;
  ctx.fillStyle = `hsl(${textHue}, 100%, 60%)`;
  ctx.shadowColor = `hsl(${textHue}, 100%, 50%)`;
  ctx.shadowBlur = Math.round(15 * s);
  const bounce = Math.sin(now * 0.005) * Math.round(5 * s);
  ctx.fillText(AH_STRINGS.game.feverTime, W / 2, Math.round(30 * s) + bounce);
  ctx.shadowBlur = 0;
  ctx.restore();
};

/** コンボ表示描画 */
export const drawCombo = (ctx: CanvasRenderingContext2D, combo: ComboState, now: number, consts: GameConstants = CONSTANTS): void => {
  if (combo.count < 2) return;
  const { WIDTH: W } = consts.CANVAS;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // コンボ数に応じた色
  let color = '#ffdd00';
  if (combo.count >= 5) {
    // レインボー
    const hue = (now * 0.3) % 360;
    color = `hsl(${hue}, 100%, 60%)`;
  } else if (combo.count >= 3) {
    color = '#ff6600';
  }

  const s = getDrawScale(consts);
  const scale = 1 + Math.sin(now * 0.01) * 0.1;
  ctx.font = `bold ${Math.floor(28 * s * scale)}px ${FONT_STACK_BODY}`;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.round(15 * s);
  ctx.fillText(`x${combo.count} COMBO!`, W / 2, Math.round(60 * s));
  ctx.shadowBlur = 0;

  ctx.restore();
};

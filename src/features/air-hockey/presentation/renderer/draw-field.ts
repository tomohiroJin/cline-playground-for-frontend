/**
 * 背景・台・ゴール・障害物・速度ゾーン・シールドの描画
 */
import { CONSTANTS, type GameConstants } from '../../domain/constants';
import type { EffectState, FieldConfig, GameEffects, Obstacle, ObstacleState } from '../../domain/types';
import { getDrawScale } from './renderer-utils';

/** 背景グラデーション（静的） */
export const clear = (ctx: CanvasRenderingContext2D, consts: GameConstants = CONSTANTS, _now = 0): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgb(18, 22, 28)');
  grad.addColorStop(1, 'rgb(8, 12, 18)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
};

/** 外枠と、台の面の照明 */
const drawFrame = (ctx: CanvasRenderingContext2D, field: FieldConfig, consts: GameConstants): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const s = getDrawScale(consts);

  // P1-02: 外枠（木目風グラデーション + 多重線）
  const frameGrad = ctx.createLinearGradient(0, 0, W, H);
  frameGrad.addColorStop(0, '#2a1810');
  frameGrad.addColorStop(0.5, '#3d2518');
  frameGrad.addColorStop(1, '#1a0e08');
  ctx.strokeStyle = frameGrad;
  const frameW = Math.round(12 * s);
  const frameOuter = Math.round(6 * s);
  const frameInner = Math.round(12 * s);
  ctx.lineWidth = frameW;
  ctx.strokeRect(frameOuter, frameOuter, W - frameOuter * 2, H - frameOuter * 2);

  // 内枠（光沢ハイライト）
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(frameInner, frameInner, W - frameInner * 2, H - frameInner * 2);

  // フィールドカラーのネオン枠線
  ctx.strokeStyle = field.color;
  ctx.lineWidth = 2;
  ctx.shadowColor = field.color;
  ctx.shadowBlur = Math.round(15 * s);
  ctx.strokeRect(frameInner, frameInner, W - frameInner * 2, H - frameInner * 2);
  ctx.shadowBlur = 0;

  // P1-03: フィールド面の照明効果（放射グラデーション）
  const lightGrad = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, H * 0.6);
  lightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
  lightGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.015)');
  lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
  ctx.fillStyle = lightGrad;
  ctx.fillRect(frameInner, frameInner, W - frameInner * 2, H - frameInner * 2);
};

/** 中央の線と円 */
const drawCenterMarks = (ctx: CanvasRenderingContext2D, field: FieldConfig, consts: GameConstants): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const s = getDrawScale(consts);

  // P1-04: 中央ライン（二重線 + 装飾）
  const lineMargin = Math.round(15 * s);
  const lineGap = Math.round(3 * s);
  ctx.strokeStyle = field.color + '33';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lineMargin, H / 2);
  ctx.lineTo(W - lineMargin, H / 2);
  ctx.stroke();

  ctx.strokeStyle = field.color + '66';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lineMargin, H / 2 - lineGap);
  ctx.lineTo(W - lineMargin, H / 2 - lineGap);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(lineMargin, H / 2 + lineGap);
  ctx.lineTo(W - lineMargin, H / 2 + lineGap);
  ctx.stroke();

  // 中央円（装飾 + ネオングロー）
  const centerCircleR = Math.round(60 * s);
  const centerDotR = Math.round(8 * s);
  ctx.shadowColor = field.color;
  ctx.shadowBlur = Math.round(15 * s);
  ctx.strokeStyle = field.color + '55';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, centerCircleR, 0, Math.PI * 2);
  ctx.stroke();
  // 内側の小円
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, centerDotR, 0, Math.PI * 2);
  ctx.fillStyle = field.color + '44';
  ctx.fill();
  ctx.shadowBlur = 0;
};

/** 上下のゴール（幅は、点差で狭くなることがある） */
const drawGoals = (ctx: CanvasRenderingContext2D, goalSizeOf: (side: 'player' | 'cpu') => number, consts: GameConstants): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const s = getDrawScale(consts);

  // P1-05: ゴールエリア（LED風発光）
  const ledH = Math.round(6 * s);
  const ledSpacing = Math.round(12 * s);
  const drawGoalLED = (y: number, gs: number, color: string, glowColor: string) => {
    const gx = W / 2 - gs / 2;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = Math.round(25 * s);
    ctx.fillStyle = color;
    ctx.fillRect(gx, y, gs, ledH);
    // LED 粒感ドット
    ctx.shadowBlur = 0;
    const dotCount = Math.floor(gs / ledSpacing);
    for (let i = 0; i < dotCount; i++) {
      const dx = gx + ledSpacing / 2 + i * ledSpacing;
      ctx.beginPath();
      ctx.arc(dx, y + ledH / 2, Math.round(2 * s), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.fill();
    }
  };
  drawGoalLED(0, goalSizeOf('cpu'), '#ff3333', '#ff0000');
  drawGoalLED(H - ledH, goalSizeOf('player'), '#33ffff', '#00ffff');
};

/** 障害物（壊れたものは、復活の直前だけ点滅する） */
const drawObstacle = (
  ctx: CanvasRenderingContext2D, field: FieldConfig, ob: Obstacle, obState: ObstacleState | undefined, consts: GameConstants, now: number
): void => {
  // 破壊済みの障害物: 復活間近で点滅表示
  if (obState?.destroyed) {
    const respawnMs = field.obstacleRespawnMs ?? consts.TIMING.OBSTACLE_RESPAWN;
    const elapsed = now - obState.destroyedAt;
    if (elapsed > respawnMs - 1000) {
      const blink = Math.sin(now * 0.015) > 0;
      if (blink) {
        ctx.beginPath();
        ctx.arc(ob.x, ob.y, ob.r * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = field.color + '22';
        ctx.fill();
      }
    }
    return;
  }

  const hpRatio = obState ? obState.hp / obState.maxHp : 1;
  // HP に応じてサイズ変化（0.5〜1.0）
  const sizeScale = 0.5 + 0.5 * hpRatio;
  const drawR = ob.r * sizeScale;

  // HP に応じた色変化
  let fillColor: string;
  let strokeColor: string;
  if (!obState || hpRatio === 1) {
    fillColor = field.color + '44';
    strokeColor = field.color;
  } else if (hpRatio > 0.5) {
    fillColor = '#ffaa0044';
    strokeColor = '#ffaa00';
  } else {
    fillColor = '#ff333344';
    strokeColor = '#ff3333';
  }

  // ダメージ時のネオン効果を強化
  if (obState && hpRatio < 1) {
    ctx.shadowColor = strokeColor;
    ctx.shadowBlur = 10 + (1 - hpRatio) * 15;
  }

  ctx.beginPath();
  ctx.arc(ob.x, ob.y, drawR, 0, Math.PI * 2);
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.shadowBlur = 0;
};

/** 台・ゴール・障害物 */
export const drawField = (
  ctx: CanvasRenderingContext2D, field: FieldConfig, consts: GameConstants = CONSTANTS, obstacleStates: ObstacleState[] = [], now = 0,
  goalSizeOf: (side: 'player' | 'cpu') => number = () => field.goalSize
): void => {
  drawFrame(ctx, field, consts);
  drawCenterMarks(ctx, field, consts);
  drawGoals(ctx, goalSizeOf, consts);
  field.obstacles.forEach((obstacle, i) => drawObstacle(ctx, field, obstacle, obstacleStates[i], consts, now));
};

export const drawEffectZones = (ctx: CanvasRenderingContext2D, effects: GameEffects, now: number, consts: GameConstants = CONSTANTS): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const isActive = (eff: EffectState) => eff?.speed && now - eff.speed.start < eff.speed.duration;
  if (isActive(effects.player)) {
    ctx.fillStyle = '#00ffff20';
    ctx.fillRect(5, H / 2, W - 10, H / 2 - 5);
  }
  if (isActive(effects.cpu)) {
    ctx.fillStyle = '#ff444420';
    ctx.fillRect(5, 5, W - 10, H / 2 - 5);
  }
};

/** シールドバリア描画 */
export const drawShield = (
  ctx: CanvasRenderingContext2D, isPlayer: boolean, goalSize: number, consts: GameConstants = CONSTANTS
): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const y = isPlayer ? H - 8 : 8;

  ctx.save();
  ctx.strokeStyle = '#FFD700';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#FFD700';
  ctx.shadowBlur = 15;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(W / 2 - goalSize / 2, y);
  ctx.lineTo(W / 2 + goalSize / 2, y);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.restore();
};

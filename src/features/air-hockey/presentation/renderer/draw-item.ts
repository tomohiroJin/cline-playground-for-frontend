/**
 * アイテムの描画（盤上のアイテム・取ったときの光・効果の残り）
 */
import { ITEMS } from '../../domain/config';
import { CONSTANTS, type GameConstants } from '../../domain/constants';
import type { GameEffects, GameState, Item } from '../../domain/types';
import { FONT_STACK_BODY } from './canvas-fonts';
import { getDrawScale } from './renderer-utils';

export const drawCircle = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fillStyle: string,
  strokeStyle: string | null = null,
  lineWidth = 2
): void => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
};

export const drawItem = (ctx: CanvasRenderingContext2D, item: Item, now: number, consts: GameConstants = CONSTANTS): void => {
  const { ITEM: IR } = consts.SIZES;
  const pulse = 1 + Math.sin(now * 0.008) * 0.2;
  drawCircle(ctx, item.x, item.y, IR * pulse, item.color);
  ctx.fillStyle = '#fff';
  const s2 = getDrawScale(consts);
  ctx.font = `bold ${Math.round(14 * s2)}px ${FONT_STACK_BODY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.icon, item.x, item.y);
};

export const drawFlash = (
  ctx: CanvasRenderingContext2D,
  flash: GameState['flash'],
  now: number,
  consts: GameConstants = CONSTANTS
): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  if (!flash || now - flash.time >= consts.TIMING.FLASH) return;
  const alpha = 1 - (now - flash.time) / consts.TIMING.FLASH;
  ctx.fillStyle = `rgba(255,255,255,${alpha * 0.3})`;
  ctx.fillRect(0, 0, W, H);
  const item = ITEMS.find(i => i.id === flash.type);
  if (item) {
    const s = getDrawScale(consts);
    ctx.font = `bold ${Math.round(18 * s)}px ${FONT_STACK_BODY}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fillText(`${item.icon} ${item.name}!`, W / 2, H / 2);
  }
};

export const drawHUD = (ctx: CanvasRenderingContext2D, effects: GameEffects, now: number, consts: GameConstants = CONSTANTS): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const s = getDrawScale(consts);
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(12 * s)}px ${FONT_STACK_BODY}`;
  const playerEff = effects.player;
  if (playerEff.speed && now - playerEff.speed.start < playerEff.speed.duration) {
    const remaining = Math.ceil(
      (playerEff.speed.duration - (now - playerEff.speed.start)) / 1000
    );
    ctx.fillStyle = '#00ffff';
    ctx.fillText(`⚡${remaining}s`, W / 2, H - Math.round(25 * s));
  }
  if (playerEff.invisible > 0) {
    ctx.fillStyle = '#ff00ff';
    ctx.fillText(`👻x${playerEff.invisible}`, W / 2, H - Math.round(45 * s));
  }
};

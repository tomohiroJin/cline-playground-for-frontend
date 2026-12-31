/**
 * 物を「通す／止める」の合図の描画（ゴールの光と、初回だけの一言）
 */
import { CONSTANTS, type GameConstants } from '../../domain/constants';
import type { ItemCue } from '../../domain/item-guide';
import type { Item } from '../../domain/types';
import { AH_STRINGS } from '../i18n-strings';
import { FONT_STACK_BODY } from './canvas-fonts';
import { getDrawScale } from './renderer-utils';

/** 光がゴールから盤の中へ伸びる長さ（px） */
const GLOW_LENGTH = 110;

export type ItemCueStyle = {
  /** 明るさの倍率（FEVER 中は控えめにする） */
  strength: number;
  /** 点滅させない（動きを減らす設定） */
  isSteady: boolean;
};

/** ゴールの口から、盤の中へ広がる光。受け取れる物は物の色、相手に渡りそうな物は警告の色 */
export const drawItemCue = (
  ctx: CanvasRenderingContext2D,
  { side, kind, color, closeness }: ItemCue,
  goalSize: number,
  now: number,
  { strength, isSteady }: ItemCueStyle,
  consts: GameConstants = CONSTANTS
): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const inward = side === 'player' ? -1 : 1;
  const goalY = side === 'player' ? H : 0;
  const left = W / 2 - goalSize / 2;
  const right = W / 2 + goalSize / 2;
  // 警告は速く点滅させ、色だけに頼らず見分けられるようにする
  const pulse = isSteady ? 1 : 0.8 + Math.sin(now * (kind === 'warn' ? 0.018 : 0.006)) * 0.2;

  ctx.save();
  ctx.globalAlpha = strength * pulse * (0.45 + closeness * 0.4);
  const glow = ctx.createLinearGradient(0, goalY, 0, goalY + inward * GLOW_LENGTH);
  glow.addColorStop(0, color);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.moveTo(left, goalY);
  ctx.lineTo(left - 40, goalY + inward * GLOW_LENGTH);
  ctx.lineTo(right + 40, goalY + inward * GLOW_LENGTH);
  ctx.lineTo(right, goalY);
  ctx.fill();

  // 受け取れるゴールには中へ招く矢印、警告のゴールには口をふさぐ線を重ねる
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (kind === 'receive') {
    for (const depth of [34, 58]) {
      ctx.moveTo(W / 2 - 22, goalY + inward * (depth + 14));
      ctx.lineTo(W / 2, goalY + inward * depth);
      ctx.lineTo(W / 2 + 22, goalY + inward * (depth + 14));
    }
  } else {
    ctx.moveTo(left, goalY + inward * 20);
    ctx.lineTo(right, goalY + inward * 20);
  }
  ctx.stroke();
  ctx.restore();
};

/** 初めて自陣へ物が来たとき、物のそばに短く出す一言 */
export const drawItemHint = (ctx: CanvasRenderingContext2D, item: Item, consts: GameConstants = CONSTANTS): void => {
  const { WIDTH: W } = consts.CANVAS;
  const s = getDrawScale(consts);
  const text = AH_STRINGS.game.itemHint;

  ctx.save();
  ctx.font = `bold ${Math.round(20 * s)}px ${FONT_STACK_BODY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + Math.round(24 * s);
  const height = Math.round(36 * s);
  const margin = Math.round(8 * s);
  const x = Math.max(margin + width / 2, Math.min(W - margin - width / 2, item.x));
  const y = item.y - consts.SIZES.ITEM - Math.round(30 * s);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, 8);
  ctx.fill();
  ctx.strokeStyle = item.color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y);
  ctx.restore();
};

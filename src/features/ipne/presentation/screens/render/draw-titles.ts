/**
 * 画面に大きく出す題字（層の始まり・ボスの接近）
 */
import { getStageConfig } from '../../../domain/config/stage-config';
import type { StageNumber } from '../../../domain/types/stage';
import { HUD } from '../../hud-theme';

/** 1文字ずつ間を空けて中央に書く（canvas の letterSpacing は古い Safari で使えないため） */
const fillSpacedText = (ctx: CanvasRenderingContext2D, text: string, centerX: number, y: number, step: number): void => {
  const letters = [...text];
  letters.forEach((letter, index) => ctx.fillText(letter, centerX + (index - (letters.length - 1) / 2) * step, y));
};

/** 層の名前。中央から左右へ細い線を伸ばす */
export const drawStageTitle = (
  ctx: CanvasRenderingContext2D, width: number, height: number, stage: StageNumber, alpha: number
): void => {
  const size = Math.round(width / 15);
  const centerY = height * 0.36;
  ctx.save();
  ctx.globalAlpha = alpha;
  const band = ctx.createLinearGradient(0, centerY - size * 2, 0, centerY + size * 2);
  band.addColorStop(0, 'rgba(4, 5, 8, 0)');
  band.addColorStop(0.5, 'rgba(4, 5, 8, 0.8)');
  band.addColorStop(1, 'rgba(4, 5, 8, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, centerY - size * 2, width, size * 4);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = HUD.lamp;
  ctx.font = `${size}px ${HUD.serif}`;
  fillSpacedText(ctx, getStageConfig(stage).name, width / 2, centerY, size * 1.5);
  const reach = width * 0.3 * alpha;
  ctx.fillStyle = 'rgba(255, 181, 98, 0.6)';
  ctx.fillRect(width / 2 - reach, centerY - size * 0.95, reach * 2, 1);
  ctx.fillRect(width / 2 - reach, centerY + size * 0.95, reach * 2, 1);
  ctx.restore();
};

/** ボスの接近。赤い帯に警告を流す */
export const drawBossWarning = (ctx: CanvasRenderingContext2D, width: number, height: number, now: number): void => {
  const size = Math.round(width / 28);
  const centerY = height * 0.2;
  const half = size * 1.1;
  ctx.save();
  ctx.fillStyle = 'rgba(96, 10, 8, 0.78)';
  ctx.fillRect(0, centerY - half, width, half * 2);
  // 帯の上下で、斜めの縞を逆向きに流す
  ctx.fillStyle = HUD.danger;
  const stripe = size * 0.8;
  const drift = (now / 12) % (stripe * 2);
  for (const [top, direction] of [[centerY - half, 1], [centerY + half - size * 0.22, -1]] as const) {
    for (let x = -stripe * 2; x < width + stripe * 2; x += stripe * 2) {
      const left = x + drift * direction;
      ctx.fillRect(left, top, stripe, size * 0.22);
    }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(255, 236, 224, ${0.75 + 0.25 * Math.sin(now / 90)})`;
  ctx.font = `bold ${size}px ${HUD.serif}`;
  fillSpacedText(ctx, '強大な反応体を検知', width / 2, centerY, size * 1.25);
  ctx.restore();
};

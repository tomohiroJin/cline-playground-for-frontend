/**
 * Canvas の描画の入口
 *
 * 描くものの種類ごとに draw-*.ts に分けてある。重ねる順番は game-loop/draw.ts が決める。
 */
import {
  drawGoalEffect,
  drawReaction,
  drawVignette,
  drawParticles,
  drawShockwave,
  drawFeverEffect,
  drawCombo,
} from './draw-effects';
import { clear, drawField, drawEffectZones, drawShield } from './draw-field';
import { drawCircle, drawItem, drawFlash, drawHUD } from './draw-item';
import { drawItemCue, drawItemHint } from './draw-item-guide';
import { drawMallet, drawMagnetEffect } from './draw-mallet';
import { drawCountdown, drawPauseOverlay, drawHelp, drawToast } from './draw-overlays';
import { drawPuckTrail, drawSpeedLines, drawPuck } from './draw-puck';

export const renderer = {
  clear,
  drawField,
  drawEffectZones,
  drawShield,
  drawMallet,
  drawMagnetEffect,
  drawPuckTrail,
  drawSpeedLines,
  drawPuck,
  drawCircle,
  drawItem,
  drawItemCue,
  drawItemHint,
  drawFlash,
  drawHUD,
  drawGoalEffect,
  drawReaction,
  drawVignette,
  drawParticles,
  drawShockwave,
  drawFeverEffect,
  drawCombo,
  drawCountdown,
  drawPauseOverlay,
  drawHelp,
  drawToast,
};

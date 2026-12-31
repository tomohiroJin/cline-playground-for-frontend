/**
 * ワールド描画層（背景・地形・パス・罠・壁・アイテム）
 */
import { canSeeTrap, getTrapAlpha } from '../../../domain/value-objects/player-class';
import { ItemType } from '../../../domain/types/items';
import type { ItemTypeValue } from '../../../domain/types/items';
import { drawHalo } from '../../effects/lighting';
import { getItemSprite } from '../../sprites/item-sprites';
import { getTrapSpriteSheet } from '../../sprites/trap-sprites';
import { drawGroundShadow } from './ground-shadow';
import { drawSpecialWalls, drawTerrain } from './draw-terrain';
import type { FrameContext } from './render-context';

/** 品が放つ光の色 */
export const ITEM_GLOW: Record<ItemTypeValue, readonly [number, number, number]> = {
  [ItemType.HEALTH_SMALL]: [80, 240, 160],
  [ItemType.HEALTH_LARGE]: [255, 110, 110],
  [ItemType.HEALTH_FULL]: [255, 214, 110],
  [ItemType.LEVEL_UP]: [255, 110, 190],
  [ItemType.MAP_REVEAL]: [240, 226, 180],
  [ItemType.KEY]: [255, 208, 84],
};

/** デバッグ用の道筋 */
const drawPath = ({ ctx, path, tileSize, offsetX, offsetY, cameraOrigin }: FrameContext): void => {
  ctx.strokeStyle = '#ff00ff';
  ctx.lineWidth = Math.max(2, tileSize / 4);
  ctx.beginPath();
  path.forEach(({ x, y }, index) => {
    const screenX = offsetX + (x - cameraOrigin.x) * tileSize + tileSize / 2;
    const screenY = offsetY + (y - cameraOrigin.y) * tileSize + tileSize / 2;
    if (index === 0) ctx.moveTo(screenX, screenY);
    else ctx.lineTo(screenX, screenY);
  });
  ctx.stroke();
};

const drawTraps = ({ ctx, traps, player, now, tileSize, spriteScale, spriteRenderer, toScreenPosition }: FrameContext): void => {
  for (const trap of traps) {
    // 職業に応じた可視性判定
    if (!canSeeTrap(player.playerClass, trap.state)) continue;
    const center = toScreenPosition(trap);
    ctx.globalAlpha = getTrapAlpha(player.playerClass, trap.state);
    spriteRenderer.drawAnimatedSprite(
      ctx, getTrapSpriteSheet(trap.type), now, center.x - tileSize / 2, center.y - tileSize / 2, spriteScale
    );
    ctx.globalAlpha = 1;
  }
};

/** 品を、光をまとって浮いているように描く */
const drawItems = ({ ctx, items, now, tileSize, spriteScale, spriteRenderer, toScreenPosition }: FrameContext): void => {
  for (const item of items) {
    const center = toScreenPosition(item);
    const lift = (1 + Math.sin(now / 420 + item.x + item.y)) * tileSize * 0.05;
    const art = getItemSprite(item.type);
    const sprite = 'sprites' in art ? art.sprites[Math.floor(now / art.frameDuration) % art.sprites.length] : art;
    const size = sprite.width * spriteScale;
    drawGroundShadow(ctx, center.x, center.y, size * 1.2, lift);
    drawHalo(ctx, center.x, center.y - lift, tileSize * 0.8, ITEM_GLOW[item.type], 0.4);
    spriteRenderer.drawSprite(
      ctx, sprite, Math.round(center.x - size / 2), Math.round(center.y - size / 2 - lift), spriteScale, { outline: true }
    );
  }
};

/**
 * ワールド描画層を描画する
 *
 * シェイクの save/translate は含むが restore は含まない（後段で復元）。
 */
export function drawWorld(frame: FrameContext, shakeOffset: { x: number; y: number } | null): void {
  const { ctx, canvas, debugState, path } = frame;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (shakeOffset) {
    ctx.save();
    ctx.translate(shakeOffset.x, shakeOffset.y);
  }

  drawTerrain(frame);
  if (debugState.enabled && debugState.showPath && path.length > 1) drawPath(frame);
  drawTraps(frame);
  drawSpecialWalls(frame);
  drawItems(frame);
}

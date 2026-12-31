/**
 * 地形の描画（床・壁の正面・壁の天面・影・飾り・ゴールとスタート）
 */
import { TileType } from '../../../domain/types/world';
import { WallState, WallType } from '../../../domain/types/gimmicks';
import type { Wall } from '../../../domain/types/gimmicks';
import { canSeeSpecialWall, getWallAlpha } from '../../../domain/value-objects/player-class';
import { drawHalo, getFlicker } from '../../effects/lighting';
import {
  FLOOR_DECOR_SPRITES, getFloorDecorIndex, getWallDecor, isWallFace, RUNE_ROWS, TORCH_BRACKET_SPRITE, WallDecor,
} from '../../sprites/terrain-decor';
import { getPatternOffset, getTerrainAtlas } from '../../sprites/terrain-painter';
import { getTerrainTheme, TEXELS_PER_TILE } from '../../sprites/terrain-texture';
import { hashTileCoord } from '../../sprites/tile-variation';
import type { FrameContext } from './render-context';

const GOAL_LOCKED = [255, 120, 84] as const;
const GOAL_OPEN = [110, 255, 170] as const;

/** ゴールの色。鍵を持つと開いた色に変わる */
export const getGoalColor = (hasKey: boolean): readonly [number, number, number] => (hasKey ? GOAL_OPEN : GOAL_LOCKED);

const toRgba = ([r, g, b]: readonly [number, number, number], alpha: number): string => `rgba(${r}, ${g}, ${b}, ${alpha})`;

/** 画面に入っているマスを、左上の px とともに順に渡す */
export const forEachVisibleTile = (
  { map, viewport, useFullMap, drawWidth, drawHeight, offsetX, offsetY, cameraOrigin, tileSize }: FrameContext,
  visit: (x: number, y: number, left: number, top: number) => void
): void => {
  for (let vy = 0; vy < drawHeight; vy++) {
    for (let vx = 0; vx < drawWidth; vx++) {
      const x = useFullMap ? vx : viewport.x + vx;
      const y = useFullMap ? vy : viewport.y + vy;
      if (map[y]?.[x] === undefined) continue;
      visit(
        x, y,
        Math.round(offsetX + (x - cameraOrigin.x) * tileSize),
        Math.round(offsetY + (y - cameraOrigin.y) * tileSize)
      );
    }
  }
};

/** 光る紋様を1つ描く */
const drawRune = (frame: FrameContext, x: number, y: number, left: number, top: number): void => {
  const { ctx, tileSize, now, currentStage } = frame;
  const rows = RUNE_ROWS[hashTileCoord(x, y) % RUNE_ROWS.length];
  const { glow } = getTerrainTheme(currentStage);
  const dot = tileSize / TEXELS_PER_TILE;
  const pulse = 0.55 + 0.45 * Math.sin(now / 900 + x);
  const originX = left + (tileSize - rows[0].length * dot * 2) / 2;
  const originY = top + dot * 11;
  rows.forEach((row, rowIndex) => {
    [...row].forEach((key, column) => {
      if (key === '.') return;
      ctx.fillStyle = toRgba(glow, (key === '2' ? 0.85 : 0.4) * (0.5 + pulse * 0.5));
      ctx.fillRect(Math.round(originX + column * dot * 2), Math.round(originY + rowIndex * dot * 2), Math.ceil(dot * 2), Math.ceil(dot * 2));
    });
  });
  drawHalo(ctx, left + tileSize / 2, top + tileSize * 0.6, tileSize * 0.9, glow, 0.14 * pulse);
};

/** 松明の炎 */
const drawFlame = (frame: FrameContext, x: number, left: number, top: number): void => {
  const { ctx, tileSize, now, currentStage } = frame;
  const { glow } = getTerrainTheme(currentStage);
  const dot = tileSize / TEXELS_PER_TILE;
  const centerX = left + tileSize / 2;
  const baseY = top + dot * 13;
  const beat = Math.floor(now / 90) + x * 3;
  for (let i = 0; i < 5; i++) {
    const width = [6, 6, 4, 4, 2][i] * dot;
    const sway = (hashTileCoord(beat, i) % 3 - 1) * dot * (i > 1 ? 1 : 0);
    ctx.fillStyle = i < 2 ? '#fff8e0' : toRgba(glow, 1 - i * 0.12);
    ctx.fillRect(Math.round(centerX - width / 2 + sway), Math.round(baseY - (i + 1) * dot * 2), Math.ceil(width), Math.ceil(dot * 2));
  }
  drawHalo(ctx, centerX, baseY - dot * 4, tileSize * 1.5 * getFlicker(now, x), glow, 0.42);
};

/** 壁際の床に落ちる影 */
const drawFloorShadow = (frame: FrameContext, x: number, y: number, left: number, top: number): void => {
  const { ctx, map, tileSize } = frame;
  const isWall = (dx: number, dy: number) => map[y + dy]?.[x + dx] === TileType.WALL;
  const band = Math.max(1, Math.round(tileSize / 8));
  if (isWall(0, -1)) {
    [0.5, 0.34, 0.2, 0.1].forEach((alpha, index) => {
      ctx.fillStyle = `rgba(6, 4, 12, ${alpha})`;
      ctx.fillRect(left, top + band * index, tileSize, band);
    });
  }
  for (const side of [-1, 1]) {
    if (!isWall(side, 0)) continue;
    [0.3, 0.14].forEach((alpha, index) => {
      ctx.fillStyle = `rgba(6, 4, 12, ${alpha})`;
      ctx.fillRect(side < 0 ? left + band * index : left + tileSize - band * (index + 1), top, band, tileSize);
    });
  }
};

/** 天面と床の境に、石の縁を付ける */
const drawCapRim = (frame: FrameContext, x: number, y: number, left: number, top: number): void => {
  const { ctx, map, tileSize, currentStage } = frame;
  const { rim } = getTerrainTheme(currentStage);
  const isOpen = (dx: number, dy: number) => {
    const tile = map[y + dy]?.[x + dx];
    return tile !== undefined && tile !== TileType.WALL;
  };
  const wide = Math.max(1, Math.round((tileSize / TEXELS_PER_TILE) * 4));
  const thin = Math.max(1, Math.round(tileSize / TEXELS_PER_TILE));
  const strip = (sx: number, sy: number, width: number, height: number, alpha: number) => {
    ctx.fillStyle = toRgba(rim, alpha);
    ctx.fillRect(sx, sy, width, height);
  };
  if (isOpen(-1, 0)) {
    strip(left, top, wide, tileSize, 0.6);
    strip(left, top, thin, tileSize, 0.7);
  }
  if (isOpen(1, 0)) {
    strip(left + tileSize - wide, top, wide, tileSize, 0.42);
    strip(left + tileSize - thin, top, thin, tileSize, 0.5);
  }
  if (isOpen(0, -1)) {
    strip(left, top, tileSize, wide, 0.7);
    strip(left, top, tileSize, thin, 0.8);
  }
};

const drawFloorTile = (frame: FrameContext, x: number, y: number, left: number, top: number): void => {
  const { ctx, map, tileSize, currentStage, spriteRenderer, spriteScale } = frame;
  const { floor } = getTerrainAtlas(currentStage, tileSize);
  ctx.drawImage(
    floor, getPatternOffset(x, tileSize), getPatternOffset(y, tileSize), tileSize, tileSize, left, top, tileSize, tileSize
  );
  const decorIndex = getFloorDecorIndex(map, x, y, FLOOR_DECOR_SPRITES.length);
  if (decorIndex !== undefined) {
    const sprite = FLOOR_DECOR_SPRITES[decorIndex];
    spriteRenderer.drawSprite(
      ctx, sprite,
      Math.round(left + (tileSize - sprite.width * spriteScale) / 2),
      Math.round(top + (tileSize - sprite.height * spriteScale) * 0.65),
      spriteScale
    );
  }
  drawFloorShadow(frame, x, y, left, top);
};

const drawWallTile = (frame: FrameContext, x: number, y: number, left: number, top: number): void => {
  const { ctx, map, tileSize, currentStage, spriteRenderer, spriteScale, useFullMap, glowQueue } = frame;
  const atlas = getTerrainAtlas(currentStage, tileSize);
  if (!isWallFace(map, x, y)) {
    ctx.drawImage(
      atlas.wallCap, getPatternOffset(x, tileSize), getPatternOffset(y, tileSize), tileSize, tileSize, left, top, tileSize, tileSize
    );
    drawCapRim(frame, x, y, left, top);
    return;
  }
  ctx.drawImage(atlas.wallFace, getPatternOffset(x, tileSize), 0, tileSize, tileSize, left, top, tileSize, tileSize);
  if (useFullMap) return;
  const decor = getWallDecor(map, x, y);
  if (decor === WallDecor.TORCH) {
    spriteRenderer.drawSprite(
      ctx, TORCH_BRACKET_SPRITE,
      Math.round(left + (tileSize - TORCH_BRACKET_SPRITE.width * spriteScale) / 2), Math.round(top + 13 * spriteScale), spriteScale
    );
    glowQueue.push(() => drawFlame(frame, x, left, top));
  } else if (decor === WallDecor.RUNE) {
    glowQueue.push(() => drawRune(frame, x, y, left, top));
  }
};

/** 光る輪を重ねた陣。ゴールとスタートの目印 */
const drawSigil = (
  frame: FrameContext, left: number, top: number, color: readonly [number, number, number], isActive: boolean
): void => {
  const { ctx, tileSize, now } = frame;
  const centerX = left + tileSize / 2;
  const centerY = top + tileSize / 2;
  const unit = tileSize / TEXELS_PER_TILE;
  const strength = isActive ? 1 : 0.45;
  const spin = (now / (isActive ? 1600 : 5000)) % (Math.PI * 2);
  ctx.save();
  ctx.strokeStyle = toRgba(color, 0.9 * strength);
  ctx.lineWidth = Math.max(1, unit * 1.6);
  for (const [radius, arcs, turn] of [[14, 3, 1], [10, 4, -1.4]] as const) {
    for (let i = 0; i < arcs; i++) {
      const from = spin * turn + (i / arcs) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * unit, from, from + (Math.PI * 2 / arcs) * 0.72);
      ctx.stroke();
    }
  }
  ctx.fillStyle = toRgba(color, 0.75 * strength);
  ctx.beginPath();
  ctx.moveTo(centerX, centerY - 6 * unit);
  ctx.lineTo(centerX + 4 * unit, centerY);
  ctx.lineTo(centerX, centerY + 6 * unit);
  ctx.lineTo(centerX - 4 * unit, centerY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawHalo(ctx, centerX, centerY, tileSize * (isActive ? 1.8 : 1), color, 0.45 * strength);
};

/** 開いたゴールから立ちのぼる光の柱 */
const drawGoalPillar = ({ ctx, tileSize, now }: FrameContext, left: number, top: number): void => {
  const height = tileSize * 2.6;
  const gradient = ctx.createLinearGradient(0, top + tileSize * 0.7 - height, 0, top + tileSize * 0.7);
  gradient.addColorStop(0, toRgba(GOAL_OPEN, 0));
  gradient.addColorStop(1, toRgba(GOAL_OPEN, 0.34 + 0.1 * Math.sin(now / 300)));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = gradient;
  ctx.fillRect(left + tileSize * 0.18, top + tileSize * 0.7 - height, tileSize * 0.64, height);
  ctx.restore();
};

/** 床・壁・スタートとゴール */
export const drawTerrain = (frame: FrameContext): void => {
  const { map, player, currentStage, glowQueue } = frame;
  forEachVisibleTile(frame, (x, y, left, top) => {
    const tile = map[y][x];
    if (tile === TileType.WALL) {
      drawWallTile(frame, x, y, left, top);
      return;
    }
    drawFloorTile(frame, x, y, left, top);
    if (tile === TileType.GOAL) {
      glowQueue.push(() => {
        drawSigil(frame, left, top, getGoalColor(player.hasKey), player.hasKey);
        if (player.hasKey) drawGoalPillar(frame, left, top);
      });
    } else if (tile === TileType.START) {
      const { glow } = getTerrainTheme(currentStage);
      drawSigil(frame, left, top, glow, false);
    }
  });
};

/** ひびの線（マスを 0〜1 とした折れ線）。壊れかけは2本とも描く */
const CRACK_LINES = [
  [[0.18, 0.12], [0.36, 0.34], [0.3, 0.52], [0.54, 0.68], [0.5, 0.94]],
  [[0.86, 0.2], [0.64, 0.36], [0.72, 0.56], [0.54, 0.68], [0.8, 0.86]],
] as const;

const drawCracks = ({ ctx, tileSize }: FrameContext, left: number, top: number, count: number): void => {
  const width = Math.max(2, tileSize / 16);
  for (const [color, shift, lineWidth] of [['#0b0807', 0, width], ['rgba(255, 214, 150, 0.55)', width * 0.7, width * 0.4]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    for (const line of CRACK_LINES.slice(0, count)) {
      ctx.beginPath();
      line.forEach(([x, y], index) => {
        const px = left + x * tileSize + shift;
        const py = top + y * tileSize;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
  }
};

/** 特殊壁（壊せる壁・すり抜け壁・見えない壁） */
const drawSpecialWall = (frame: FrameContext, wall: Wall): void => {
  const { ctx, tileSize, now, currentStage, toScreenPosition, spriteRenderer, spriteScale } = frame;
  const center = toScreenPosition(wall);
  const left = Math.round(center.x - tileSize / 2);
  const top = Math.round(center.y - tileSize / 2);
  const { floor, wallFace } = getTerrainAtlas(currentStage, tileSize);
  const { glow } = getTerrainTheme(currentStage);
  const drawFloor = () => ctx.drawImage(
    floor, getPatternOffset(wall.x, tileSize), getPatternOffset(wall.y, tileSize), tileSize, tileSize, left, top, tileSize, tileSize
  );

  if (wall.type === WallType.BREAKABLE) {
    if (wall.state === WallState.BROKEN) {
      drawFloor();
      const rubble = FLOOR_DECOR_SPRITES[0];
      spriteRenderer.drawSprite(
        ctx, rubble, Math.round(center.x - (rubble.width * spriteScale) / 2), Math.round(center.y - (rubble.height * spriteScale) / 2), spriteScale
      );
      return;
    }
    ctx.drawImage(wallFace, getPatternOffset(wall.x, tileSize), 0, tileSize, tileSize, left, top, tileSize, tileSize);
    drawCracks(frame, left, top, wall.state === WallState.DAMAGED ? 2 : 1);
    return;
  }

  // すり抜け壁は床が透けてゆらぎ、見えない壁は薄いガラスの板に見せる
  const isPassable = wall.type === WallType.PASSABLE;
  if (isPassable) {
    drawFloor();
    ctx.fillStyle = toRgba(glow, 0.16);
    ctx.fillRect(left, top, tileSize, tileSize);
    for (let i = 0; i < 4; i++) {
      const offset = ((now / 1400 + i / 4) % 1) * tileSize;
      ctx.fillStyle = toRgba(glow, 0.3);
      ctx.fillRect(left, Math.round(top + tileSize - offset), tileSize, Math.max(1, Math.round(tileSize / 24)));
    }
    return;
  }
  ctx.fillStyle = 'rgba(190, 220, 255, 0.22)';
  ctx.fillRect(left, top, tileSize, tileSize);
  ctx.strokeStyle = 'rgba(220, 240, 255, 0.8)';
  ctx.lineWidth = Math.max(1, tileSize / 24);
  ctx.strokeRect(left + 1, top + 1, tileSize - 2, tileSize - 2);
  ctx.beginPath();
  ctx.moveTo(left + tileSize * 0.2, top + tileSize * 0.6);
  ctx.lineTo(left + tileSize * 0.6, top + tileSize * 0.2);
  ctx.stroke();
};

export const drawSpecialWalls = (frame: FrameContext): void => {
  const { ctx, walls, player } = frame;
  for (const wall of walls) {
    if (wall.type === WallType.NORMAL || !canSeeSpecialWall(player.playerClass, wall.type, wall.state)) continue;
    ctx.save();
    ctx.globalAlpha = getWallAlpha(player.playerClass, wall.type, wall.state);
    drawSpecialWall(frame, wall);
    ctx.restore();
  }
};

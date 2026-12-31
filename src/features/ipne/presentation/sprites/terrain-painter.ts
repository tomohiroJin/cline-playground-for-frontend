/**
 * 地形の模様を、画面のマスの大きさに合わせた canvas にして使い回す
 */
import type { StageNumber } from '../../domain/types/stage';
import {
  getTerrainTheme, paintFloor, paintWallCap, paintWallFace, PATTERN_TILES, TEXELS_PER_TILE,
} from './terrain-texture';
import type { Texture } from './terrain-texture';

export interface TerrainAtlas {
  floor: HTMLCanvasElement;
  wallFace: HTMLCanvasElement;
  wallCap: HTMLCanvasElement;
}

const createCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const toCanvas = ({ width, height, data }: Texture, scale: number): HTMLCanvasElement => {
  const source = createCanvas(width, height);
  source.getContext('2d')?.putImageData(new ImageData(data, width, height), 0, 0);
  const scaled = createCanvas(Math.round(width * scale), Math.round(height * scale));
  const ctx = scaled.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0, scaled.width, scaled.height);
  }
  return scaled;
};

let cached: { key: string; atlas: TerrainAtlas } | undefined;

/** 今の層とマスの大きさの模様。画面に出ているのは1層だけなので、直前の1組だけを覚える */
export const getTerrainAtlas = (stage: StageNumber | undefined, tileSize: number): TerrainAtlas => {
  const key = `${stage}-${tileSize}`;
  if (cached?.key === key) return cached.atlas;
  const theme = getTerrainTheme(stage);
  const scale = tileSize / TEXELS_PER_TILE;
  const atlas = {
    floor: toCanvas(paintFloor(theme), scale),
    wallFace: toCanvas(paintWallFace(theme), scale),
    wallCap: toCanvas(paintWallCap(theme), scale),
  };
  cached = { key, atlas };
  return atlas;
};

/** 模様の中での、そのマスの位置（px） */
export const getPatternOffset = (tile: number, tileSize: number): number =>
  (((tile % PATTERN_TILES) + PATTERN_TILES) % PATTERN_TILES) * tileSize;

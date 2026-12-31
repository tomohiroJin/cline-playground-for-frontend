/**
 * 灯りと影
 *
 * 小さな canvas に光の強さを描き、引き伸ばして画面に掛け合わせる。小さく描くので軽く、
 * 影の縁も自然にぼける。
 */
import type { StageNumber } from '../../domain/types/stage';
import type { Position } from '../../domain/types/world';
import { getTerrainTheme } from '../sprites/terrain-texture';

type Rgb = readonly [number, number, number];

/** 光源（位置と半径はマス単位、画面の左上が原点） */
export interface Light {
  x: number;
  y: number;
  radius: number;
  color: Rgb;
  /** 強さ（0〜1） */
  strength: number;
}

export interface LightingInput {
  /** 画面に見えているマス数 */
  columns: number;
  rows: number;
  stage: StageNumber | undefined;
  /** 自分の灯り。shape は壁で遮られた形 */
  lantern: Light & { shape: readonly Position[] };
  lights: readonly Light[];
}

/** 光を描く canvas の、1マスあたりの点数 */
const RESOLUTION = 10;

/** 灯りの届かない所の明るさ。通路の形と敵の姿が読める程度に残す */
const AMBIENT: Record<StageNumber, Rgb> = {
  1: [92, 84, 98],
  2: [84, 92, 116],
  3: [70, 98, 108],
  4: [90, 78, 124],
  5: [104, 74, 82],
};

const toRgba = ([r, g, b]: Rgb, alpha: number): string => `rgba(${r}, ${g}, ${b}, ${alpha})`;

/** 炎のゆらぎ（0.9〜1.1 前後）。seed で光源ごとにずらす */
export const getFlicker = (now: number, seed: number): number =>
  1 + Math.sin(now / 90 + seed * 1.7) * 0.03 + Math.sin(now / 37 + seed * 4.1) * 0.02 + Math.sin(now / 410 + seed) * 0.04;

/** 自分の灯りの色（層の灯りの色を、白に寄せて混ぜる） */
export const getLanternColor = (stage: StageNumber | undefined): Rgb => {
  const { glow } = getTerrainTheme(stage);
  return [(255 * 2 + glow[0]) / 3, (240 * 2 + glow[1]) / 3, (218 * 2 + glow[2]) / 3].map(Math.round) as unknown as Rgb;
};

let lightCanvas: HTMLCanvasElement | undefined;

const getLightContext = (width: number, height: number): CanvasRenderingContext2D | null => {
  lightCanvas ??= document.createElement('canvas');
  if (lightCanvas.width !== width) lightCanvas.width = width;
  if (lightCanvas.height !== height) lightCanvas.height = height;
  return lightCanvas.getContext('2d');
};

const createFalloff = (ctx: CanvasRenderingContext2D, { x, y, radius, color, strength }: Light): CanvasGradient => {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, toRgba(color, strength));
  gradient.addColorStop(0.45, toRgba(color, strength * 0.62));
  gradient.addColorStop(0.75, toRgba(color, strength * 0.22));
  gradient.addColorStop(1, toRgba(color, 0));
  return gradient;
};

/** 画面全体に灯りと影を掛ける */
export const drawLighting = (target: CanvasRenderingContext2D, input: LightingInput, width: number, height: number): void => {
  const { columns, rows, stage, lantern, lights } = input;
  const ctx = getLightContext(Math.ceil(columns * RESOLUTION), Math.ceil(rows * RESOLUTION));
  if (!ctx || !lightCanvas) return;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = toRgba(AMBIENT[stage ?? 1], 1);
  ctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);
  ctx.setTransform(RESOLUTION, 0, 0, RESOLUTION, 0, 0);
  ctx.globalCompositeOperation = 'lighter';

  for (const light of lights) {
    ctx.fillStyle = createFalloff(ctx, light);
    ctx.fillRect(light.x - light.radius, light.y - light.radius, light.radius * 2, light.radius * 2);
  }

  ctx.fillStyle = createFalloff(ctx, lantern);
  ctx.beginPath();
  lantern.shape.forEach(({ x, y }, index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();

  target.save();
  target.globalCompositeOperation = 'multiply';
  target.imageSmoothingEnabled = true;
  target.drawImage(lightCanvas, 0, 0, width, height);
  target.restore();
};

/** 光源のまわりのにじみ（画面に足し合わせる。位置と半径は px） */
export const drawHalo = (
  ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: Rgb, strength: number
): void => {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, toRgba(color, strength));
  gradient.addColorStop(0.4, toRgba(color, strength * 0.3));
  gradient.addColorStop(1, toRgba(color, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
};

/**
 * 形の部品から、陰影の付いたドット絵を作る（純粋関数）
 *
 * 球・肢・面・光を後ろから順に重ね、左上からの光で明るさの段を決める。1点ずつ手で打つより、
 * 立体感と構えの違いをそろえやすい。光る点は、暗がりでも光って見えるよう別の絵としても取り出せる。
 */
import type { Position } from '../../domain/types/world';
import type { SpriteDefinition } from './sprite-data';

/** 暗い→明るい順の5色 */
export type Ramp = readonly [string, string, string, string, string];

interface PartBase {
  ramp: string;
  /** 明るさのずらし（奥の部品を暗くするのに使う） */
  tone?: number;
}

export type Part =
  | (PartBase & { kind: 'ball'; x: number; y: number; rx: number; ry: number })
  | (PartBase & { kind: 'limb'; from: Position; to: Position; r1: number; r2: number })
  | (PartBase & { kind: 'plate'; points: readonly Position[] })
  /** 光る点。ramp の明るいほうの色で塗り、陰影を付けない */
  | (PartBase & { kind: 'glow'; x: number; y: number; rx: number; ry: number });

export interface SculptOptions {
  size: number;
  ramps: Readonly<Record<string, Ramp>>;
  parts: readonly Part[];
}

/** 部品の1点の見え方。level は 0（影）〜1（光）、edge は輪郭に近いか */
interface Surface {
  level: number;
  isEdge: boolean;
}

const LIGHT = { x: -0.5, y: -0.68, z: 0.54 };
const RAMP_SIZE = 5;
/** 段の境目をなじませる市松の幅 */
const DITHER = 0.05;

const shadeSphere = (nx: number, ny: number): Surface => {
  const distance = nx * nx + ny * ny;
  const nz = Math.sqrt(Math.max(0, 1 - distance));
  const lit = nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z;
  return { level: 0.36 + lit * 0.6, isEdge: distance > 0.78 };
};

const isInsidePolygon = (points: readonly Position[], x: number, y: number): boolean => {
  let isInside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i];
    const b = points[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) isInside = !isInside;
  }
  return isInside;
};

const surfaceAt = (part: Part, x: number, y: number): Surface | undefined => {
  switch (part.kind) {
    case 'ball':
    case 'glow': {
      const nx = (x - part.x) / part.rx;
      const ny = (y - part.y) / part.ry;
      if (nx * nx + ny * ny > 1) return undefined;
      return part.kind === 'ball'
        ? shadeSphere(nx, ny)
        : { level: 1 - Math.hypot(nx, ny) * 0.55, isEdge: false };
    }
    case 'limb': {
      const dx = part.to.x - part.from.x;
      const dy = part.to.y - part.from.y;
      const length = dx * dx + dy * dy;
      const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((x - part.from.x) * dx + (y - part.from.y) * dy) / length));
      const radius = part.r1 + (part.r2 - part.r1) * t;
      const nx = (x - part.from.x - dx * t) / radius;
      const ny = (y - part.from.y - dy * t) / radius;
      return nx * nx + ny * ny > 1 ? undefined : shadeSphere(nx, ny);
    }
    case 'plate': {
      if (!isInsidePolygon(part.points, x, y)) return undefined;
      const { points } = part;
      const has = (dx: number, dy: number) => isInsidePolygon(points, x + dx, y + dy);
      if (!has(0, 1) || !has(1, 0)) return { level: 0.2, isEdge: true };
      if (!has(0, -1) || !has(-1, 0)) return { level: 0.92, isEdge: false };
      return { level: 0.55, isEdge: false };
    }
  }
};

const glowSprites = new WeakMap<SpriteDefinition, SpriteDefinition>();

/** その絵の光る所だけを抜き出した絵（光る所がなければ undefined） */
export const getGlowSprite = (sprite: SpriteDefinition): SpriteDefinition | undefined => glowSprites.get(sprite);

export const sculpt = ({ size, ramps, parts }: SculptOptions): SpriteDefinition => {
  const names = Object.keys(ramps);
  const palette = ['', ...names.flatMap(name => [...ramps[name]])];
  const pixels = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const glowPixels = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  let hasGlow = false;

  for (const part of parts) {
    const base = names.indexOf(part.ramp) * RAMP_SIZE + 1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const surface = surfaceAt(part, x + 0.5, y + 0.5);
        if (!surface) continue;
        const isGlow = part.kind === 'glow';
        // 手前の部品の影側の縁は、後ろの部品に重なる所だけ締めて輪郭を立てる
        const isSeam = surface.isEdge && surface.level < 0.42 && pixels[y][x] !== 0;
        const dither = isGlow ? 0 : ((x + y) % 2 === 0 ? DITHER : -DITHER);
        const level = isSeam ? 0 : surface.level + (part.tone ?? 0) + dither;
        const step = Math.max(0, Math.min(RAMP_SIZE - 1, Math.floor(level * RAMP_SIZE)));
        const color = base + (isGlow ? Math.max(2, step) : step);
        pixels[y][x] = color;
        glowPixels[y][x] = isGlow ? color : 0;
        hasGlow ||= isGlow;
      }
    }
  }

  const sprite: SpriteDefinition = { width: size, height: size, pixels, palette };
  if (hasGlow) glowSprites.set(sprite, { width: size, height: size, pixels: glowPixels, palette });
  return sprite;
};

/** 左右対称の部品を作る（axis は中心の x 座標） */
export const mirror = (parts: readonly Part[], axis: number): Part[] => {
  const flip = (x: number) => axis * 2 - x;
  return parts.map(part => {
    switch (part.kind) {
      case 'ball':
      case 'glow':
        return { ...part, x: flip(part.x) };
      case 'limb':
        return { ...part, from: { ...part.from, x: flip(part.from.x) }, to: { ...part.to, x: flip(part.to.x) } };
      case 'plate':
        return { ...part, points: part.points.map(point => ({ ...point, x: flip(point.x) })) };
    }
  });
};

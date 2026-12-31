/**
 * 迷宮の地形の模様（純粋関数）
 *
 * 床の敷石・壁の正面・壁の天面を、座標のハッシュだけから作る。同じ場所は必ず同じ見た目になる。
 * 1マスずつ同じ絵を並べると繰り返しが目立つので、床は4×4マス、壁は4マス幅を1枚として作る。
 */
import type { StageNumber } from '../../domain/types/stage';
import { hashTileCoord } from './tile-variation';

/** 1マスのドット数 */
export const TEXELS_PER_TILE = 32;
/** 床と壁の模様が一巡するマス数 */
export const PATTERN_TILES = 4;

type Rgb = readonly [number, number, number];

export interface TerrainTheme {
  /** 床の敷石 */
  floor: Rgb;
  /** 壁の正面の石 */
  wall: Rgb;
  /** 壁の天面 */
  cap: Rgb;
  /** 天面の縁（床との境） */
  rim: Rgb;
  /** 苔・結晶など、すき間に入る色 */
  growth: Rgb;
  /** 床に飛び散る量（0〜1） */
  growthRate: number;
  /** 灯りと、光る紋様の色 */
  glow: Rgb;
}

const THEMES: Record<StageNumber, TerrainTheme> = {
  // 第一層: 乾いた砂岩と松明
  1: { floor: [107, 95, 86], wall: [165, 130, 93], cap: [30, 25, 23], rim: [120, 98, 72], growth: [92, 104, 58], growthRate: 0.35, glow: [255, 170, 84] },
  // 第二層: 冷えた石と青白い灯り
  2: { floor: [88, 95, 111], wall: [125, 142, 169], cap: [22, 25, 33], rim: [98, 112, 138], growth: [78, 98, 84], growthRate: 0.25, glow: [150, 200, 255] },
  // 第三層: 水気と光る苔
  3: { floor: [63, 100, 102], wall: [90, 155, 148], cap: [13, 28, 31], rim: [82, 146, 136], growth: [70, 200, 160], growthRate: 0.5, glow: [96, 255, 214] },
  // 第四層: 紫の結晶
  4: { floor: [86, 74, 118], wall: [130, 107, 186], cap: [22, 16, 36], rim: [124, 98, 184], growth: [150, 96, 226], growthRate: 0.3, glow: [200, 144, 255] },
  // 最深部: 焼けた岩と赤い脈
  5: { floor: [102, 67, 67], wall: [162, 86, 79], cap: [29, 13, 15], rim: [148, 72, 60], growth: [224, 84, 44], growthRate: 0.3, glow: [255, 112, 64] },
};

export const getTerrainTheme = (stage: StageNumber | undefined): TerrainTheme => THEMES[stage ?? 1];

export interface Texture {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
}

/** 0〜1 の、座標で決まる乱数 */
const noise = (x: number, y: number, salt: number): number => {
  const hash = Math.imul(hashTileCoord(x + salt * 131, y - salt * 57) ^ 0x5bd1e995, 0x27d4eb2d);
  return ((hash ^ (hash >>> 15)) >>> 0) / 2 ** 32;
};

/** なだらかな濃淡（縁がつながるよう size で一巡する） */
const smoothNoise = (x: number, y: number, cell: number, width: number, height: number, salt: number): number => {
  const columns = Math.max(1, Math.round(width / cell));
  const rows = Math.max(1, Math.round(height / cell));
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const tx = ease(x / cell - gx);
  const ty = ease(y / cell - gy);
  const at = (cx: number, cy: number) => noise(cx % columns, cy % rows, salt);
  const top = at(gx, gy) * (1 - tx) + at(gx + 1, gy) * tx;
  const bottom = at(gx, gy + 1) * (1 - tx) + at(gx + 1, gy + 1) * tx;
  return top * (1 - ty) + bottom * ty;
};

const createTexture = (width: number, height: number): Texture => ({
  width, height, data: new Uint8ClampedArray(width * height * 4),
});

/** 明るさを段にして、ドット絵の色数に抑える */
const quantize = (level: number): number => Math.round(level * 14) / 14;

const plot = ({ width, data }: Texture, x: number, y: number, [r, g, b]: Rgb, level: number): void => {
  const offset = (y * width + x) * 4;
  const light = quantize(level);
  data[offset] = r * light;
  data[offset + 1] = g * light;
  data[offset + 2] = b * light;
  data[offset + 3] = 255;
};

interface Stone { left: number; top: number; right: number; bottom: number }

/** 石1つの中での明るさ。縁は目地、内側の左上は光、右下は影になる */
const stoneLevel = (x: number, y: number, stone: Stone, tone: number): { level: number; isJoint: boolean } => {
  const left = x - stone.left;
  const top = y - stone.top;
  const right = stone.right - 1 - x;
  const bottom = stone.bottom - 1 - y;
  const isCorner = Math.min(left, right) + Math.min(top, bottom) < 2;
  if (right === 0 || bottom === 0 || isCorner) return { level: 0.3, isJoint: true };
  if (left === 0 || top === 0) return { level: tone + 0.2, isJoint: false };
  if (right === 1 || bottom === 1) return { level: tone - 0.17, isJoint: false };
  return { level: tone, isJoint: false };
};

/** 敷石の割り付け。16ドットの升目を、大小の石で埋める */
const layFloorStones = (size: number): Stone[] => {
  const unit = TEXELS_PER_TILE / 2;
  const cells = size / unit;
  const used = new Set<string>();
  const stones: Stone[] = [];
  const shapes = [[2, 2], [3, 2], [2, 1], [1, 2], [1, 1]] as const;
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      if (used.has(`${cx},${cy}`)) continue;
      const start = Math.floor(noise(cx, cy, 3) * shapes.length);
      const isFree = ([w, h]: readonly [number, number]) => {
        if (cx + w > cells || cy + h > cells) return false;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (used.has(`${cx + x},${cy + y}`)) return false;
        return true;
      };
      const [w, h] = [...shapes.slice(start), ...shapes].find(isFree) ?? [1, 1];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) used.add(`${cx + x},${cy + y}`);
      stones.push({ left: cx * unit, top: cy * unit, right: (cx + w) * unit, bottom: (cy + h) * unit });
    }
  }
  return stones;
};

/** ひび。始点から折れ曲がりながら伸びる線の点の集まり */
const traceCracks = (size: number, count: number, salt: number): Set<number> => {
  const points = new Set<number>();
  for (let i = 0; i < count; i++) {
    let x = Math.floor(noise(i, 1, salt) * size);
    let y = Math.floor(noise(i, 2, salt) * size);
    const drift = noise(i, 3, salt) * 2 - 1;
    for (let step = 0; step < 14; step++) {
      points.add((((y + size) % size) * size) + ((x + size) % size));
      if (noise(i, step + 10, salt) < 0.5 + drift * 0.4) x += drift > 0 ? 1 : -1;
      else y += 1;
    }
  }
  return points;
};

/** 床の敷石（4×4マス） */
export const paintFloor = ({ floor, growth, growthRate }: TerrainTheme): Texture => {
  const size = TEXELS_PER_TILE * PATTERN_TILES;
  const texture = createTexture(size, size);
  const cracks = traceCracks(size, 9, 7);
  layFloorStones(size).forEach((stone, index) => {
    const tone = 0.74 + (noise(index, 0, 5) - 0.5) * 0.2;
    for (let y = stone.top; y < stone.bottom; y++) {
      for (let x = stone.left; x < stone.right; x++) {
        const { level, isJoint } = stoneLevel(x, y, stone, tone);
        const stain = (smoothNoise(x, y, 16, size, size, 11) - 0.5) * 0.24;
        const grain = (noise(x, y, 13) - 0.5) * 0.1;
        const isCrack = cracks.has(y * size + x);
        const isGrown = smoothNoise(x, y, 32, size, size, 17) > 1 - growthRate * 0.75 &&
          noise(x, y, 19) < (isJoint ? 0.75 : 0.1);
        if (isGrown) plot(texture, x, y, growth, 0.5 + noise(x, y, 23) * 0.3);
        else plot(texture, x, y, floor, isCrack ? 0.36 : level + (isJoint ? 0 : stain + grain));
      }
    }
  });
  return texture;
};

/** 壁の上端の笠石の高さ（ドット） */
const COPING = 6;
/** 石積みの段の上端（笠石の下から床まで） */
const COURSES = [COPING, 15, 24, TEXELS_PER_TILE] as const;

/** 壁の正面（4マス幅×1マス）。上に笠石、下に大きさの違う石を3段積む */
export const paintWallFace = ({ wall, rim, growth, growthRate }: TerrainTheme): Texture => {
  const width = TEXELS_PER_TILE * PATTERN_TILES;
  const height = TEXELS_PER_TILE;
  const texture = createTexture(width, height);

  for (let y = 0; y < COPING; y++) {
    for (let x = 0; x < width; x++) {
      const isJoint = x % 26 === 25;
      const level = y === 0 ? 0.72 : y === 1 ? 1.24 : y === COPING - 1 ? 0.3 : 0.94 - y * 0.05;
      plot(texture, x, y, rim, (isJoint ? 0.45 : level) + (noise(x, y, 31) - 0.5) * 0.12);
    }
  }

  for (let course = 0; course < COURSES.length - 1; course++) {
    const top = COURSES[course];
    const bottom = COURSES[course + 1];
    let left = 0;
    for (let index = 0; left < width; index++) {
      const wanted = left + 13 + Math.floor(noise(index, course, 37) * 12);
      const right = width - wanted < 11 ? width : wanted;
      const tone = 0.76 + (noise(index, course, 41) - 0.5) * 0.24;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const { level, isJoint } = stoneLevel(x, y, { left, top, right, bottom }, tone);
          // 笠石の影と、床に近いほど暗くなる汚れ
          const shade = y < COPING + 4 ? 0.62 + (y - COPING) * 0.1 : 1 - ((y - COPING) / height) * 0.3;
          const grain = (noise(x, y, 43) - 0.5) * 0.13;
          const hang = smoothNoise(x, 0, 16, width, 16, 47);
          const isGrown = hang > 1 - growthRate * 0.7 && y < COPING + hang * 16 && noise(x, y, 53) < 0.6;
          if (isGrown) plot(texture, x, y, growth, (0.5 + noise(x, y, 59) * 0.35) * shade);
          else plot(texture, x, y, wall, (level + (isJoint ? 0 : grain)) * shade);
        }
      }
      left = right;
    }
  }
  return texture;
};

/** 壁の天面（4×4マス）。目立たせず、わずかな岩肌だけを付ける */
export const paintWallCap = ({ cap }: TerrainTheme): Texture => {
  const size = TEXELS_PER_TILE * PATTERN_TILES;
  const texture = createTexture(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const rock = smoothNoise(x, y, 16, size, size, 61) * 0.5 + smoothNoise(x, y, 8, size, size, 67) * 0.3;
      plot(texture, x, y, cap, 0.68 + rock * 0.7 + (noise(x, y, 71) - 0.5) * 0.1);
    }
  }
  return texture;
};

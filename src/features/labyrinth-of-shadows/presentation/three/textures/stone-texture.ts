/**
 * 石積みのプロシージャルテクスチャを Uint8Array（RGBA）に決定論的生成する純粋モジュール。
 * canvas API に依存しない（jsdom は canvas 2D の getImageData を標準実装しないため）。
 * R3F 側はこの配列を THREE.DataTexture に渡してマップとして供給する。
 *
 * 先に石の高さを作り、色・粗さ・法線をすべて高さから導く。上下左右がつながる（繰り返せる）。
 */

/** 石テクスチャの種別（基調色・石の大きさ・濡れ方を変える）。block は目地の無い一枚の石 */
export type StoneKind = 'wall' | 'floor' | 'ceiling' | 'block';

/** 生成された石テクスチャ（各配列は size*size*4 の RGBA） */
export interface StoneTexture {
  color: Uint8Array;
  roughness: Uint8Array;
  /** RGB が面の向き、A が高さ */
  normal: Uint8Array;
  size: number;
}

interface StoneStyle {
  /** 石の基調色（RGB） */
  readonly tone: readonly [number, number, number];
  /** 段の数と、1段あたりの石の数。段が 0 なら目地を作らない */
  readonly rows: number;
  readonly columns: number;
  /** 苔や染みの色と、広がる割合 */
  readonly stain: readonly [number, number, number];
  readonly stainAmount: number;
  /** 水たまりの割合 */
  readonly wet: number;
}

const STYLES: Record<StoneKind, StoneStyle> = {
  wall: { tone: [92, 93, 95], rows: 7, columns: 4, stain: [52, 62, 44], stainAmount: 0.42, wet: 0.1 },
  floor: { tone: [76, 78, 82], rows: 5, columns: 5, stain: [38, 40, 36], stainAmount: 0.4, wet: 0.45 },
  ceiling: { tone: [48, 46, 46], rows: 5, columns: 3, stain: [26, 26, 28], stainAmount: 0.5, wet: 0 },
  block: { tone: [98, 97, 95], rows: 0, columns: 0, stain: [60, 62, 54], stainAmount: 0.35, wet: 0 },
};

/** 目地の幅（段の高さに対する割合）と、角の丸みの幅 */
const MORTAR = 0.03;
const BEVEL = 0.15;
const MORTAR_SHADE = 0.5;
const NORMAL_STRENGTH = 3.6;

/** mulberry32: シード付き決定論的 PRNG（Math.random 非使用でテスト決定性を担保） */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smoothstep = (from: number, to: number, v: number): number => smooth(clamp01((v - from) / (to - from)));

/** cells×cells の格子の乱数をなめらかにつないだ、繰り返せるノイズ（0〜1）を field へ足す */
const addNoise = (field: Float32Array, size: number, cells: number, weight: number, rand: () => number): void => {
  const grid = Float32Array.from({ length: cells * cells }, rand);
  // 横の位置ごとの格子と割合は、どの行でも同じなので先に求めておく
  const left = new Uint16Array(size);
  const right = new Uint16Array(size);
  const blend = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    const at = (x / size) * cells;
    left[x] = Math.floor(at);
    right[x] = (left[x] + 1) % cells;
    blend[x] = smooth(at - left[x]);
  }
  for (let y = 0; y < size; y++) {
    const top = left[y] * cells;
    const bottom = right[y] * cells;
    const fy = blend[y];
    for (let x = 0; x < size; x++) {
      const upper = grid[top + left[x]] * (1 - blend[x]) + grid[top + right[x]] * blend[x];
      const lower = grid[bottom + left[x]] * (1 - blend[x]) + grid[bottom + right[x]] * blend[x];
      field[y * size + x] += (upper * (1 - fy) + lower * fy) * weight;
    }
  }
};

/** 細かさの違うノイズを重ねた、画素ごとの値（0〜1） */
const createFractal = (size: number, cells: number, octaves: number, rand: () => number): Float32Array => {
  const field = new Float32Array(size * size);
  const total = 2 - 2 ** (1 - octaves);
  for (let i = 0; i < octaves; i++) addNoise(field, size, cells * 2 ** i, 1 / 2 ** i / total, rand);
  return field;
};

/** 1つの石 */
interface Stone {
  readonly from: number;
  readonly to: number;
  readonly shade: number;
  readonly tint: number;
  readonly lift: number;
}

/** 石の並び。段の高さと石の幅をばらつかせ、端の石は反対側へ続ける */
const layStones = ({ rows, columns }: StoneStyle, rand: () => number) => {
  const heights = Array.from({ length: rows }, () => 0.75 + rand() * 0.5);
  const totalHeight = heights.reduce((a, b) => a + b, 0);
  let top = 0;
  return heights.map(h => {
    const from = top;
    top += h / totalHeight;
    const offset = rand();
    const widths = Array.from({ length: columns }, () => 0.6 + rand() * 0.8);
    const totalWidth = widths.reduce((a, b) => a + b, 0);
    let left = 0;
    const stones = widths.map((w): Stone => {
      const start = left;
      left += w / totalWidth;
      return { from: start, to: left, shade: 0.72 + rand() * 0.5, tint: rand() - 0.5, lift: rand() * 0.25 };
    });
    return { from, to: top, offset, stones };
  });
};

const clampByte = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));

/** 目地の無い石 */
const SLAB: Stone = { from: 0, to: 1, shade: 1, tint: 0, lift: 0.1 };

/** 並びの中から、at を含む物を探す */
const findSpan = <T extends { readonly to: number }>(spans: readonly T[], at: number): T => {
  let i = 0;
  while (i < spans.length - 1 && at >= spans[i].to) i++;
  return spans[i];
};

/** 石の並びから、画素ごとの高さ・明るさ・色味を求める */
const buildFields = (size: number, style: StoneStyle, rand: () => number) => {
  const courses = layStones(style, rand);
  const rough = createFractal(size, 16, 5, rand);
  const wobble = createFractal(size, 12, 1, rand);
  const chips = createFractal(size, 9, 3, rand);
  const veins = createFractal(size, 5, 4, rand);
  const pits = createFractal(size, 64, 2, rand);
  const height = new Float32Array(size * size);
  const shade = new Float32Array(size * size);
  const tint = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      // 一枚石には目地が無い
      let edge = 1;
      let stone = SLAB;
      if (courses.length > 0) {
        // 目地をまっすぐにしない
        const v = (y / size + (wobble[i] - 0.5) * 0.02 + 1) % 1;
        const course = findSpan(courses, v);
        const u = (x / size + course.offset + (wobble[x * size + y] - 0.5) * 0.026 + 1) % 1;
        stone = findSpan(course.stones, u);
        // 角を丸めるため、縦横の近さを合わせて測る
        const courseHeight = course.to - course.from;
        const a = Math.max(0, BEVEL - Math.min(u - stone.from, stone.to - u) / courseHeight);
        const b = Math.max(0, BEVEL - Math.min(v - course.from, course.to - v) / courseHeight);
        edge = BEVEL - Math.sqrt(a * a + b * b);
      }
      const chipped = edge - Math.max(0, chips[i] - 0.6) * 0.5;
      const body = smoothstep(MORTAR * 0.5, BEVEL, chipped);
      // ノイズが中間の値を通る細い線を、ひびにする。欠けの多い所にだけ走らせる
      const crack = smoothstep(0.012, 0.002, Math.abs(veins[i] - 0.5)) * smoothstep(0.5, 0.62, chips[i]) * body;
      const pit = smoothstep(0.66, 0.8, pits[i]) * body;
      const surface = smoothstep(MORTAR * 0.6, MORTAR * 2, chipped);
      shade[i] = (MORTAR_SHADE + (stone.shade - MORTAR_SHADE) * surface) * (1 - crack * 0.5) * (1 - pit * 0.22);
      tint[i] = stone.tint * body;
      height[i] = body * (0.62 + stone.lift) + rough[i] * 0.32 - crack * 0.18 - pit * 0.05;
    }
  }
  return { height, shade, tint };
};

export function generateStoneTexture(opts: { size: number; seed: number; kind: StoneKind }): StoneTexture {
  const { size, seed, kind } = opts;
  const style = STYLES[kind];
  const rand = mulberry32(seed);
  const { height, shade, tint } = buildFields(size, style, rand);
  const stains = createFractal(size, 4, 4, rand);
  const grain = createFractal(size, 48, 3, rand);
  const puddles = createFractal(size, 3, 3, rand);

  const color = new Uint8Array(size * size * 4);
  const roughness = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const heightAt = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const stain = smoothstep(1 - style.stainAmount - 0.12, 1 - style.stainAmount + 0.2, stains[i]);
      // 水は低い所にたまる
      const wet = style.wet === 0 ? 0 : smoothstep(1 - style.wet, 1 - style.wet + 0.12, puddles[i] + (0.6 - height[i]) * 0.2);
      const light = shade[i] * (0.72 + grain[i] * 0.5) * (1 - wet * 0.45);
      const warm = 1 + tint[i] * 0.24;
      const rough = clampByte(255 * (0.93 - height[i] * 0.16 - wet * 0.62));
      for (let n = 0; n < 3; n++) {
        const tone = style.tone[n] * (n === 0 ? warm : n === 2 ? 1 / warm : 1);
        color[i * 4 + n] = clampByte((tone * (1 - stain * 0.7) + style.stain[n] * stain * 0.7) * light);
        roughness[i * 4 + n] = rough;
      }
      color[i * 4 + 3] = 255;
      roughness[i * 4 + 3] = 255;

      // 水面は平らになる。1画素あたりの傾きなので、画素が細かいほど強める
      const strength = NORMAL_STRENGTH * (size / 256) * (1 - wet * 0.85);
      const dx = (heightAt(x - 1, y) - heightAt(x + 1, y)) * strength;
      const dy = (heightAt(x, y - 1) - heightAt(x, y + 1)) * strength;
      const length = Math.sqrt(dx * dx + dy * dy + 1);
      normal[i * 4] = clampByte(128 + (dx / length) * 127);
      normal[i * 4 + 1] = clampByte(128 + (dy / length) * 127);
      normal[i * 4 + 2] = clampByte(128 + (1 / length) * 127);
      normal[i * 4 + 3] = clampByte(height[i] * 255);
    }
  }
  return { color, roughness, normal, size };
}

/** 古びのむら。R が全体の明暗、G が細かな斑、B が色味、A が染みの筋 */
export const generateAgeTexture = (size: number, seed: number): Uint8Array => {
  const rand = mulberry32(seed);
  const layers = [[6, 3], [20, 3], [9, 2], [24, 1]].map(([cells, octaves]) => createFractal(size, cells, octaves, rand));
  const pixels = new Uint8Array(size * size * 4);
  layers.forEach((layer, n) => layer.forEach((v, i) => { pixels[i * 4 + n] = clampByte(v * 255); }));
  return pixels;
};

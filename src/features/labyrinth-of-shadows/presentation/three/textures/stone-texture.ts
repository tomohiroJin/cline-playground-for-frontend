/**
 * 石積みのプロシージャルテクスチャを Uint8Array（RGBA）に決定論的生成する純粋モジュール。
 * canvas API に依存しない（jsdom は canvas 2D の getImageData を標準実装しないため）。
 * R3F 側はこの配列を THREE.DataTexture に渡してマップとして供給する。
 *
 * 先に石の高さを作り、色・粗さ・法線をすべて高さから導く。上下左右がつながる（繰り返せる）。
 */

/** 石テクスチャの種別（基調色・石の大きさ・濡れ方を変える） */
export type StoneKind = 'wall' | 'floor' | 'ceiling';

/** 生成された石テクスチャ（各配列は size*size*4 の RGBA） */
export interface StoneTexture {
  color: Uint8Array;
  roughness: Uint8Array;
  normal: Uint8Array;
  size: number;
}

interface StoneStyle {
  /** 石の基調色（RGB） */
  readonly tone: readonly [number, number, number];
  /** 段の数と、1段あたりの石の数 */
  readonly rows: number;
  readonly columns: number;
  /** 苔や染みの色と、広がる割合 */
  readonly stain: readonly [number, number, number];
  readonly stainAmount: number;
  /** 水たまりの割合 */
  readonly wet: number;
}

const STYLES: Record<StoneKind, StoneStyle> = {
  wall: { tone: [92, 90, 88], rows: 7, columns: 4, stain: [52, 62, 44], stainAmount: 0.42, wet: 0.1 },
  floor: { tone: [74, 73, 74], rows: 5, columns: 5, stain: [38, 40, 36], stainAmount: 0.4, wet: 0.45 },
  ceiling: { tone: [48, 46, 46], rows: 5, columns: 3, stain: [26, 26, 28], stainAmount: 0.5, wet: 0 },
};

/** 目地の幅（段の高さに対する割合）と、角の丸みの幅 */
const MORTAR = 0.035;
const BEVEL = 0.13;
const MORTAR_SHADE = 0.3;
const NORMAL_STRENGTH = 5;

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

/** cells×cells の格子の乱数をなめらかにつなぐ、繰り返せるノイズ（0〜1）。引数は 0〜1 */
const createNoise = (cells: number, rand: () => number): ((u: number, v: number) => number) => {
  const grid = Float32Array.from({ length: cells * cells }, rand);
  const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)];
  return (u, v) => {
    const x = u * cells;
    const y = v * cells;
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [smooth(x - ix), smooth(y - iy)];
    const top = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx;
    const bottom = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
};

/** 細かさの違うノイズを重ねる（0〜1） */
const createFractal = (cells: number, octaves: number, rand: () => number) => {
  const layers = Array.from({ length: octaves }, (_, i) => createNoise(cells * 2 ** i, rand));
  const total = 2 - 2 ** (1 - octaves);
  return (u: number, v: number) => layers.reduce((sum, noise, i) => sum + noise(u, v) / 2 ** i, 0) / total;
};

/** 1つの石 */
interface Stone {
  readonly left: number;
  readonly right: number;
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
      return { left: start, right: left, shade: 0.72 + rand() * 0.5, tint: rand() - 0.5, lift: rand() * 0.25 };
    });
    return { from, to: top, offset, stones };
  });
};

const clampByte = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));

/** size×size の全画素について f(u, v) を求める */
const fillField = (size: number, f: (u: number, v: number, i: number) => number): Float32Array => {
  const field = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) field[y * size + x] = f(x / size, y / size, y * size + x);
  return field;
};

/** 石の並びから、画素ごとの高さ・明るさ・色味を求める */
const buildFields = (size: number, style: StoneStyle, rand: () => number) => {
  const courses = layStones(style, rand);
  const rough = createFractal(16, 4, rand);
  const wobble = createNoise(12, rand);
  const chips = createFractal(9, 3, rand);
  const shade = new Float32Array(size * size);
  const tint = new Float32Array(size * size);

  const height = fillField(size, (u, v, i) => {
    // 目地をまっすぐにしない
    const bentV = (v + (wobble(u, v) - 0.5) * 0.022 + 1) % 1;
    const course = courses.find(c => bentV < c.to) ?? courses[courses.length - 1];
    const bentU = (u + course.offset + (wobble(v, u) - 0.5) * 0.03 + 1) % 1;
    const stone = course.stones.find(s => bentU < s.right) ?? course.stones[course.stones.length - 1];
    const courseHeight = course.to - course.from;
    const edge = Math.min(bentV - course.from, course.to - bentV, bentU - stone.left, stone.right - bentU) / courseHeight;
    const chipped = edge - Math.max(0, chips(u, v) - 0.6) * 0.5;
    const body = smoothstep(MORTAR, BEVEL, chipped);
    shade[i] = MORTAR_SHADE + (stone.shade - MORTAR_SHADE) * smoothstep(MORTAR * 0.6, MORTAR * 1.8, chipped);
    tint[i] = stone.tint * body;
    return body * (0.75 + stone.lift) + rough(u, v) * 0.32;
  });
  return { height, shade, tint };
};

export function generateStoneTexture(opts: { size: number; seed: number; kind: StoneKind }): StoneTexture {
  const { size, seed, kind } = opts;
  const style = STYLES[kind];
  const rand = mulberry32(seed);
  const { height, shade, tint } = buildFields(size, style, rand);
  const stains = createFractal(4, 4, rand);
  const grain = createFractal(48, 2, rand);
  const puddles = createFractal(3, 3, rand);

  const color = new Uint8Array(size * size * 4);
  const roughness = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const heightAt = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const [u, v] = [x / size, y / size];
      const stain = smoothstep(1 - style.stainAmount - 0.12, 1 - style.stainAmount + 0.2, stains(u, v));
      // 水は低い所にたまる
      const wet = style.wet === 0 ? 0 : smoothstep(1 - style.wet, 1 - style.wet + 0.12, puddles(u, v) + (0.6 - height[i]) * 0.2);
      const light = shade[i] * (0.72 + grain(u, v) * 0.5) * (1 - wet * 0.45);
      const warm = 1 + tint[i] * 0.16;
      const tone = [style.tone[0] * warm, style.tone[1], style.tone[2] / warm];
      tone.forEach((c, n) => {
        color[i * 4 + n] = clampByte((c * (1 - stain * 0.7) + style.stain[n] * stain * 0.7) * light);
        roughness[i * 4 + n] = clampByte(255 * (0.93 - height[i] * 0.16 - wet * 0.62));
      });
      color[i * 4 + 3] = 255;
      roughness[i * 4 + 3] = 255;

      // 水面は平らになる。1画素あたりの傾きなので、画素が細かいほど強める
      const strength = NORMAL_STRENGTH * (size / 256) * (1 - wet * 0.85);
      const dx = (heightAt(x - 1, y) - heightAt(x + 1, y)) * strength;
      const dy = (heightAt(x, y - 1) - heightAt(x, y + 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      normal[i * 4] = clampByte(128 + (dx / length) * 127);
      normal[i * 4 + 1] = clampByte(128 + (dy / length) * 127);
      normal[i * 4 + 2] = clampByte(128 + (1 / length) * 127);
      normal[i * 4 + 3] = 255;
    }
  }
  return { color, roughness, normal, size };
}

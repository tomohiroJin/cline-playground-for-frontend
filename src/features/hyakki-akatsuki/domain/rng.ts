/**
 * シードから決まる乱数。状態を持たず、(シード, 番号) から値を決める。
 * 盤面の生成にだけ使う。1手の結果には使わない。
 */
const UINT32_RANGE = 0x100000000;
const GOLDEN_RATIO = 0x9e3779b9;

// 32ビットの整数をよく混ぜる（mulberry32 の仕上げと同じ形）
const mix = (value: number): number => {
  const a = Math.imul(value ^ (value >>> 15), value | 1);
  const b = a ^ (a + Math.imul(a ^ (a >>> 7), a | 61));
  return (b ^ (b >>> 14)) >>> 0;
};

const hash = (seed: number, index: number): number => mix(mix((seed >>> 0) + GOLDEN_RATIO) + Math.imul(index + 1, GOLDEN_RATIO));

/** 0 以上 1 未満 */
export const randomAt = (seed: number, index: number): number => hash(seed, index) / UINT32_RANGE;

/** min 以上 max 以下の整数 */
export const pickInt = (seed: number, index: number, min: number, max: number): number =>
  min + Math.floor(randomAt(seed, index) * (max - min + 1));

/** 作り直しのたびに使う、別のシード（32ビットの符号なし整数） */
export const deriveSeed = (seed: number, attempt: number): number =>
  attempt === 0 ? seed >>> 0 : hash(seed ^ 0x5bd1e995, attempt);

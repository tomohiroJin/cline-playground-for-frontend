/**
 * 座標から決まるハッシュ
 *
 * 地形の模様と飾りを選ぶのに使う。毎フレーム同じ見た目にするため、乱数は使わない。
 */

/**
 * 2次元整数座標の決定論的ハッシュ（非負 32bit 整数）。
 * 大きな素数の乗算 + XOR で隣接座標の相関を崩す定番手法。
 */
export function hashTileCoord(x: number, y: number): number {
  const h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  return h >>> 0;
}

/**
 * KEYS & ARMS — 数学ユーティリティ
 * 純粋関数のみ。副作用なし、Canvas依存なし。
 */

export const TAU = Math.PI * 2;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** 乱数の補助関数の束 */
export interface Rng {
  /** lo 以上 hi 未満の値 */
  rng(lo?: number, hi?: number): number;
  /** lo 以上 hi 以下の整数 */
  rngInt(lo: number, hi: number): number;
  /** -spread 以上 spread 未満の値 */
  rngSpread(spread: number): number;
  /** 配列をシャッフル（Fisher-Yates。渡した配列を並べ替える） */
  shuffle<T>(a: T[]): T[];
}

/**
 * 乱数の補助関数を作る
 * @param random 0以上1未満の値を返す関数（呼ぶ側が渡す）
 */
export function createRng(random: () => number): Rng {
  const rng = (lo = 0, hi = 1): number => lo + random() * (hi - lo);
  const rngInt = (lo: number, hi: number): number => Math.floor(rng(lo, hi + 1));
  const rngSpread = (spread: number): number => (random() - .5) * spread * 2;

  function shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rngInt(0, i);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  return { rng, rngInt, rngSpread, shuffle };
}

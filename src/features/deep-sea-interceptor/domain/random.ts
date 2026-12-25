// ============================================================================
// Deep Sea Interceptor - 乱数
// ============================================================================

/** 0以上1未満の値を返す乱数の関数（呼ぶ側が渡す） */
export type RandomFn = () => number;

/** min 以上 max 未満の値 */
export const randomRange = (random: RandomFn, min: number, max: number): number => random() * (max - min) + min;

/** min 以上 max 以下の整数 */
export const randomInt = (random: RandomFn, min: number, max: number): number =>
  Math.floor(random() * (max - min + 1)) + min;

/** 配列からランダムに要素を選択 */
export function randomChoice<T>(random: RandomFn, arr: T[]): T {
  return arr[randomInt(random, 0, arr.length - 1)];
}

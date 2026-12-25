// 乱数の型。domain は自分で乱数を引かず、使う関数の最初の引数で受け取る

/** 乱数生成関数の型（[0, 1) の浮動小数を返す） */
export type RandomFn = () => number;

/**
 * シード付き疑似乱数ジェネレータの生成（xorshift32）
 * テスト時の再現性確保に使用
 */
export const createSeededRandom = (seed: number): RandomFn => {
  let state = seed | 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
};

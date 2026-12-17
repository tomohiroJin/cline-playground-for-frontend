/**
 * 灰燼の城壁 - URL の `?seed=<数字>` を読む（画面に出ない再現用の入口）
 *
 * 遊ぶ人の画面にはシードを出さない。E2E など再現が要る場面のためだけに残す。
 * 数字でない・範囲外（createSeed の値域 1〜2147483647 の外。0 は SeededRandom に渡せない）は無視する。
 */
import { parseSeedText } from './seed-text';

const SEED_MIN = 1;
const SEED_MAX = 2147483647;

export const readSeedFromUrl = (search: string): number | undefined => {
  const text = new URLSearchParams(search).get('seed');
  if (text === null) return undefined;
  const seed = parseSeedText(text);
  if (seed === undefined || seed < SEED_MIN || seed > SEED_MAX) return undefined;
  return seed;
};

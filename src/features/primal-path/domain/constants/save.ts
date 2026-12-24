/**
 * セーブデータの定数
 */
import type { SaveData } from '../types/save';

/** 初期セーブデータ */
export const FRESH_SAVE: Readonly<SaveData> = Object.freeze({
  bones: 0,
  tree: Object.freeze({}),
  clears: 0,
  runs: 0,
  best: Object.freeze({}),
  loopCount: 0,
});

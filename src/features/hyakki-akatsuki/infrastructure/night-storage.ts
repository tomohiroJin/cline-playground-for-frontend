/**
 * 途中の夜を localStorage に置く。残すのは、最後に手を打った1夜だけ。
 * 壊れた値は捨てる（新しい夜から始まる）。読めない・書けない環境でも、ゲームは止めない。
 */
import { parseSavedNight } from '../application/night-save';
import type { NightRepository } from '../application/night-save';

/** ゲームの保存キー `hyakki-akatsuki:v1` の配下 */
export const NIGHT_KEY = 'hyakki-akatsuki:v1:night';

const clear = (): void => {
  try {
    localStorage.removeItem(NIGHT_KEY);
  } catch {
    // 消せない環境でも、ゲームは止めない
  }
};

export const nightStorage: NightRepository = {
  load: () => {
    try {
      const raw = localStorage.getItem(NIGHT_KEY);
      if (raw === null) return undefined;
      const night = parseSavedNight(JSON.parse(raw));
      if (night === undefined) clear();
      return night;
    } catch {
      clear();
      return undefined;
    }
  },
  save: (night) => {
    try {
      localStorage.setItem(NIGHT_KEY, JSON.stringify(night));
    } catch {
      // 保存できない環境（容量切れ、保存の禁止）でも、ゲームは止めない
    }
  },
  clear,
};

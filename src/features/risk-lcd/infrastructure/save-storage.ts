import type { SaveData } from '../domain/types';
import { SAVE_KEY, LEGACY_KEYS } from './storage-constants';

// デフォルトセーブデータ
const DEFAULT: SaveData = {
  pts: 0,
  plays: 0,
  best: 0,
  bestSt: 0,
  sty: ['standard'],
  ui: [],
  eq: ['standard'],
};

/** セーブデータの読み書き（localStorage ラッパー） */
export const saveStorage = Object.freeze({
  /** 読み込む。未保存・壊れたデータ・読めない環境ではデフォルト値を返す */
  load: (): SaveData => {
    try {
      // レガシーキーからのマイグレーション
      LEGACY_KEYS.forEach((k) => {
        const old = localStorage.getItem(k);
        if (old && !localStorage.getItem(SAVE_KEY)) {
          localStorage.setItem(SAVE_KEY, old);
          localStorage.removeItem(k);
        }
      });
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = { ...DEFAULT, ...JSON.parse(raw) };
        // eq が文字列の場合は配列に変換
        if (typeof parsed.eq === 'string') parsed.eq = [parsed.eq];
        if (!Array.isArray(parsed.eq) || !parsed.eq.length)
          parsed.eq = ['standard'];
        // 既存ユーザーのチュートリアルスキップ
        if (parsed.plays > 0 && !parsed.tutorialDone) {
          parsed.tutorialDone = true;
        }
        return parsed;
      }
    } catch (e) {
      console.error('[Store] load:', e);
    }
    return { ...DEFAULT };
  },
  /** 保存する。保存できない環境でもゲームは止めない */
  save: (data: SaveData): void => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('[Store] save:', e);
    }
  },
});

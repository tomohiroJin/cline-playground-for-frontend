import { useState, useCallback, useRef } from 'react';
import type { SaveData, DailyData } from '../../domain/types';
import { SAVE_KEY, LEGACY_KEYS } from '../../infrastructure/storage-constants';
import { getDailyId } from '../../domain/seeded-random';
import { addPoints, spendPoints } from '../../domain/save-data/point-ops';
import { toggleEquip, maxEquipSlots } from '../../domain/save-data/style-ops';
import { recordDaily } from '../../domain/save-data/daily-ops';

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

// localStorage 永続化フック
export function useStore() {
  const [data, setData] = useState<SaveData>(() => {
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
  });

  // データ参照用 ref（コールバック内で最新値を参照）
  const dataRef = useRef(data);
  dataRef.current = data;

  // 保存ヘルパー
  const persist = useCallback((next: SaveData) => {
    dataRef.current = next;
    setData(next);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error('[Store] save:', e);
    }
  }, []);

  // PT追加
  const addPts = useCallback(
    (n: number) => {
      persist(addPoints(dataRef.current, n));
    },
    [persist],
  );

  // PT消費（足りなければ false）
  const spend = useCallback(
    (n: number): boolean => {
      const result = spendPoints(dataRef.current, n);
      if (!result) return false;
      persist(result);
      return true;
    },
    [persist],
  );

  // スタイル所持判定
  const hasStyle = useCallback(
    (id: string) => dataRef.current.sty.includes(id),
    [],
  );

  // アンロック所持判定
  const hasUnlock = useCallback(
    (id: string) => dataRef.current.ui.includes(id),
    [],
  );

  // スタイル購入
  const ownStyle = useCallback(
    (id: string) => {
      if (dataRef.current.sty.includes(id)) return;
      persist({ ...dataRef.current, sty: [...dataRef.current.sty, id] });
    },
    [persist],
  );

  // アンロック購入
  const ownUnlock = useCallback(
    (id: string) => {
      if (dataRef.current.ui.includes(id)) return;
      persist({ ...dataRef.current, ui: [...dataRef.current.ui, id] });
    },
    [persist],
  );

  // 最大装備スロット数
  const maxSlots = useCallback((): number => {
    return maxEquipSlots(dataRef.current);
  }, []);

  // 装備中か
  const isEq = useCallback(
    (id: string) => dataRef.current.eq.includes(id),
    [],
  );

  // 装備トグル
  const toggleEq = useCallback(
    (id: string): boolean => {
      const result = toggleEquip(dataRef.current, id);
      if (!result) return false;
      persist(result);
      return true;
    },
    [persist],
  );

  // ベスト更新
  const updateBest = useCallback(
    (score: number, stage: number) => {
      const d = dataRef.current;
      persist({
        ...d,
        best: Math.max(d.best, score),
        bestSt: Math.max(d.bestSt, stage),
        plays: d.plays + 1,
      });
    },
    [persist],
  );

  // 今日のデイリーデータを取得（日付が異なれば null）
  const getDailyData = useCallback((): DailyData | null => {
    const d = dataRef.current;
    const today = getDailyId();
    if (d.daily && d.daily.date === today) return d.daily;
    return null;
  }, []);

  // 今日のデイリーをプレイ済みか
  const isDailyPlayed = useCallback((): boolean => {
    const dd = getDailyData();
    return dd?.played ?? false;
  }, [getDailyData]);

  // デイリースコアを記録し、獲得PTを返す
  const recordDailyPlay = useCallback(
    (score: number): number => {
      const today = getDailyId();
      const result = recordDaily(dataRef.current, score, today);
      persist(result.data);
      return result.reward;
    },
    [persist],
  );

  // チュートリアル完了をマーク
  const markTutorialDone = useCallback(() => {
    const d = dataRef.current;
    if (d.tutorialDone) return;
    persist({ ...d, tutorialDone: true });
  }, [persist]);

  return {
    data,
    addPts,
    spend,
    hasStyle,
    hasUnlock,
    ownStyle,
    ownUnlock,
    maxSlots,
    isEq,
    toggleEq,
    updateBest,
    getDailyData,
    isDailyPlayed,
    recordDailyPlay,
    markTutorialDone,
  };
}

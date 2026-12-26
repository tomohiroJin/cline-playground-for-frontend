import { useState, useCallback, useRef } from 'react';
import type { SaveData, DailyData } from '../../domain/types';
import { saveStorage } from '../../infrastructure/save-storage';
import { getDailyId } from '../../domain/seeded-random';
import { addPoints, spendPoints } from '../../domain/save-data/point-ops';
import { toggleEquip, maxEquipSlots, recordStyleBest } from '../../domain/save-data/style-ops';
import { nextVolume, normalizeVolume } from '../../domain/save-data/volume-ops';
import { recordDaily } from '../../domain/save-data/daily-ops';

// セーブデータの状態管理と永続化のフック
export function useStore() {
  const [data, setData] = useState<SaveData>(saveStorage.load);

  // データ参照用 ref（コールバック内で最新値を参照）
  const dataRef = useRef(data);
  dataRef.current = data;

  // 保存ヘルパー
  const persist = useCallback((next: SaveData) => {
    dataRef.current = next;
    setData(next);
    saveStorage.save(next);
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

  // 組み合わせごとのベスト更新
  const updateStyleBest = useCallback(
    (loadout: readonly string[], score: number) => {
      persist(recordStyleBest(dataRef.current, loadout, score));
    },
    [persist],
  );

  // 今日のデイリーデータを取得（日付が異なれば null）
  const getDailyData = useCallback((): DailyData | null => {
    const d = dataRef.current;
    const today = getDailyId(new Date());
    if (d.daily && d.daily.date === today) return d.daily;
    return null;
  }, []);

  // 今日のデイリーをプレイ済みか
  const isDailyPlayed = useCallback((): boolean => {
    const dd = getDailyData();
    return dd?.played ?? false;
  }, [getDailyData]);

  // デイリーのスコアとゴーストを、遊んだ日の記録として残し、獲得PTを返す
  const recordDailyPlay = useCallback(
    (score: number, dailyId: string, ghost: string): number => {
      const result = recordDaily(dataRef.current, score, dailyId, ghost);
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

  // 音量の段階を取得
  const getVolume = useCallback(() => normalizeVolume(dataRef.current.volume), []);

  // 音量を次の段階へ
  const cycleVolume = useCallback(() => {
    persist({ ...dataRef.current, volume: nextVolume(getVolume()) });
  }, [persist, getVolume]);

  return {
    // 入力処理は初回の描画で作った関数を使い続けるので、いつ読んでも最新の値を返す
    get data() {
      return dataRef.current;
    },
    getVolume,
    cycleVolume,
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
    updateStyleBest,
    getDailyData,
    isDailyPlayed,
    recordDailyPlay,
    markTutorialDone,
  };
}

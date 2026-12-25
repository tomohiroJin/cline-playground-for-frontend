/**
 * カウントダウンタイマーフック
 */
import { useState, useCallback, useRef, useEffect } from 'react';

interface UseCountdownOptions {
  /** 時間切れ時のコールバック */
  onExpire?: () => void;
  /** 残り5秒以下でのティック音コールバック */
  onTick?: () => void;
}

interface UseCountdownReturn {
  /** 現在の残り時間（秒） */
  time: number;
  /** タイマーを開始（seconds を渡すと、その回だけ制限時間を変える） */
  start: (seconds?: number) => void;
  /** タイマーを停止 */
  stop: () => void;
}

/**
 * カウントダウンタイマー
 * @param limit 制限時間（秒）
 * @param onExpireOrOptions 時間切れコールバック、またはオプションオブジェクト
 */
export function useCountdown(
  limit: number,
  onExpireOrOptions?: (() => void) | UseCountdownOptions
): UseCountdownReturn {
  const options: UseCountdownOptions =
    typeof onExpireOrOptions === 'function'
      ? { onExpire: onExpireOrOptions }
      : onExpireOrOptions ?? {};
  const { onExpire, onTick } = options;
  const [time, setTime] = useState(limit);
  const intervalRef = useRef<number | null>(null);
  const callbackRef = useRef(onExpire);
  const prevTimeRef = useRef(limit);

  // コールバックを常に最新に保つ
  useEffect(() => {
    callbackRef.current = onExpire;
  }, [onExpire]);

  // onTickを常に最新に保つ
  const tickRef = useRef(onTick);
  useEffect(() => {
    tickRef.current = onTick;
  }, [onTick]);

  // 残り5秒以下でティック音を再生（setTime外で副作用を実行）
  useEffect(() => {
    // タイマーが減少した時のみ（リセット時は鳴らさない）
    if (time < prevTimeRef.current && time <= 5 && time > 0) {
      tickRef.current?.();
    }
    prevTimeRef.current = time;
  }, [time]);

  const start = useCallback((seconds: number = limit) => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
    }
    setTime(seconds);
    prevTimeRef.current = seconds;

    intervalRef.current = window.setInterval(() => {
      setTime((prev) => {
        if (prev <= 1) {
          if (intervalRef.current !== null) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
          // コールバックはsetTimeの外で呼び出す（ステート更新中のステート更新を避ける）
          setTimeout(() => {
            if (callbackRef.current) {
              callbackRef.current();
            }
          }, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [limit]);

  const stop = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // クリーンアップ
  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return { time, start, stop };
}

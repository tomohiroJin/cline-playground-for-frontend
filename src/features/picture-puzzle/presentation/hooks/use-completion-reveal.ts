import { useCallback, useEffect, useState } from 'react';

/** 完成した絵だけを見せる時間（ミリ秒）。境界線が消えて1枚になる演出（約2秒）を見終えられる長さ */
export const REVEAL_DURATION_MS = 2500;

const SKIP_KEYS: readonly string[] = ['Enter', ' ', 'Escape'];

/**
 * 完成したら、まず絵だけを見せ、少し後に結果を出す。待たずに進みたい人は showResult かキーで飛ばせる。
 *
 * 完成済みの盤面へ戻ってきたとき（ページを離れて戻ったとき）は、演出を繰り返さず結果から始める。
 */
export const useCompletionReveal = (completed: boolean) => {
  const [finished, setFinished] = useState(completed);
  const showResult = useCallback(() => setFinished(true), []);

  // 次の回は、また絵を見せるところから始める
  useEffect(() => {
    if (!completed) setFinished(false);
  }, [completed]);

  const revealing = completed && !finished;
  useEffect(() => {
    if (!revealing) return undefined;

    const timer = setTimeout(showResult, REVEAL_DURATION_MS);
    const handleKeyDown = (e: KeyboardEvent) => {
      // ボタンの上で押したキーは、そのボタンに任せる
      if (!SKIP_KEYS.includes(e.key) || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      showResult();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [revealing, showResult]);

  return { resultVisible: completed && finished, showResult };
};

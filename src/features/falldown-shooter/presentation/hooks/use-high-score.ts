// 記録（ランキング）の読み書きフック

import { useState, useCallback, useEffect } from 'react';
import { getHighScore, saveScore } from '../../../../shared/storage/score-storage';

interface UseHighScoreReturn {
  highScore: number;
  saveRecord: (score: number) => void;
}

/** recordKey は stageDomain.getRecordKey で作る、ランキングの枠 */
export const useHighScore = (recordKey: string): UseHighScoreReturn => {
  const [highScore, setHighScore] = useState<number>(0);

  const loadHighScore = useCallback(() => {
    getHighScore('falling-shooter', recordKey).then(setHighScore);
  }, [recordKey]);

  useEffect(() => {
    loadHighScore();
  }, [loadHighScore]);

  const saveRecord = useCallback(
    (score: number) => {
      saveScore('falling-shooter', score, recordKey)
        .then(() => loadHighScore())
        .catch(err => console.error(err));
    },
    [recordKey, loadHighScore]
  );

  return { highScore, saveRecord };
};

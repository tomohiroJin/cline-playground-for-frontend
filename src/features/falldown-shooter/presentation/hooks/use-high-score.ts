// ハイスコア読み込みフック

import { useState, useCallback, useEffect } from 'react';
import type { Difficulty } from '../../domain/types';
import { getHighScore } from '../../../../shared/storage/score-storage';

export const useHighScore = (difficulty: Difficulty): { highScore: number; loadHighScore: () => void } => {
  const [highScore, setHighScore] = useState<number>(0);

  const loadHighScore = useCallback(() => {
    getHighScore('falling-shooter', difficulty).then(setHighScore);
  }, [difficulty]);

  useEffect(() => {
    loadHighScore();
  }, [loadHighScore]);

  return { highScore, loadHighScore };
};

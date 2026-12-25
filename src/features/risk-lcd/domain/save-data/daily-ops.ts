import type { SaveData, DailyData } from '../types';
import { calculateDailyReward } from '../scoring';

// デイリースコアを記録し、更新後の SaveData と獲得報酬を返す
export function recordDaily(
  data: SaveData,
  score: number,
  today: string,
  ghost?: string,
): { data: SaveData; reward: number } {
  const prev: DailyData =
    data.daily && data.daily.date === today
      ? { ...data.daily }
      : { date: today, played: false, bestScore: 0, firstPlayRewarded: false };

  const { reward } = calculateDailyReward({
    score,
    previousBest: prev.bestScore,
    isFirstPlay: !prev.firstPlayRewarded,
  });

  // ゴーストはベストの動きと対にする。無い記録（初回・古い形式）は同点でも補う
  if (ghost && (score > prev.bestScore || (!prev.ghost && score === prev.bestScore))) {
    prev.ghost = ghost;
  }

  // デイリーデータ更新
  if (!prev.firstPlayRewarded) {
    prev.firstPlayRewarded = true;
  }
  if (score > prev.bestScore) {
    prev.bestScore = score;
  }
  prev.played = true;

  return {
    data: { ...data, daily: prev, pts: data.pts + reward },
    reward,
  };
}

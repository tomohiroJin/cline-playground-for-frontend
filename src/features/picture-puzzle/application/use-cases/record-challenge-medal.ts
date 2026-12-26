import {
  ChallengeMedal,
  compareMedal,
  evaluateChallenge,
} from '../../domain/puzzle/services/challenge-evaluator';
import { PuzzleScore } from '../../domain/types';
import { MedalStorage } from '../ports/storage-port';

/**
 * 鑑定チャレンジのメダルを判定して記録する。
 * 同じ作品×難易度でより上のメダルを持っていれば、記録は変えない。
 *
 * @returns 今回の判定結果
 */
export const recordChallengeMedal = (
  imageId: string,
  score: PuzzleScore,
  storage: MedalStorage
): ChallengeMedal => {
  const { division } = score;
  const medal = evaluateChallenge({
    elapsedSeconds: score.elapsedTime,
    actualMoves: score.moveCount,
    division,
  });
  const existing = storage.getAll().find(r => r.imageId === imageId && r.division === division);
  if (!existing || compareMedal(medal, existing.medal) > 0) {
    storage.save({ imageId, division, medal });
  }
  return medal;
};

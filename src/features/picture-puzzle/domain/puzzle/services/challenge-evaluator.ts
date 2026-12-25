import { getDivisionStandard } from '../../scoring/division-standard';

/** 鑑定メダルの種別 */
export type ChallengeMedal = 'gold' | 'silver' | 'bronze';

/** 達成判定の入力 */
export interface ChallengeInput {
  readonly elapsedSeconds: number;
  readonly actualMoves: number;
  readonly division: number;
}

/**
 * タイム＋手数の両条件から鑑定メダルを判定する純粋関数。
 * 難易度ごとの目安を、両方とも達成=gold / 片方達成=silver / クリアのみ=bronze。
 */
export const evaluateChallenge = (input: ChallengeInput): ChallengeMedal => {
  const standard = getDivisionStandard(input.division);
  const withinTime = input.elapsedSeconds <= standard.seconds;
  const withinMove = input.actualMoves <= standard.moves;

  if (withinTime && withinMove) return 'gold';
  if (withinTime || withinMove) return 'silver';
  return 'bronze';
};

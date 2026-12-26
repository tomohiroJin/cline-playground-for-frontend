import { getDivisionStandard } from '../../scoring/division-standard';

/** 鑑定メダルの種別 */
export type ChallengeMedal = 'gold' | 'silver' | 'bronze';

/** 獲得した鑑定メダル（作品×難易度ごとに最良のものを1つ） */
export interface MedalRecord {
  readonly imageId: string;
  readonly division: number;
  readonly medal: ChallengeMedal;
}

/** メダルの優劣順序（大きいほど上位） */
const MEDAL_ORDER: Record<ChallengeMedal, number> = { bronze: 0, silver: 1, gold: 2 };

/** メダルを比較する。a が上位なら正、同位で 0、下位で負 */
export const compareMedal = (a: ChallengeMedal, b: ChallengeMedal): number =>
  MEDAL_ORDER[a] - MEDAL_ORDER[b];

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

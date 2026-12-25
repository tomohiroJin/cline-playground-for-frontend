// ============================================================================
// Deep Sea Interceptor - 結果のランク
// ============================================================================

export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';

/** ランクを決める成績 */
export interface RankInput {
  stagesCleared: number;
  livesLost: number;
  maxCombo: number;
  grazeCount: number;
}

/** ランクの判定結果。点は、どの成績がどれだけ効いたかを画面に出すために分けて持つ */
export interface RankResult {
  rank: Rank;
  damagePoints: number;
  comboPoints: number;
  grazePoints: number;
  total: number;
}

/** クリアに必要なステージの数 */
export const TOTAL_STAGES = 5;

/** 被弾の回数がこの値以下なら得られる点 */
const DAMAGE_POINTS = [{ max: 0, points: 4 }, { max: 2, points: 3 }, { max: 5, points: 1 }] as const;

/** 最大コンボがこの値以上なら得られる点 */
const COMBO_POINTS = [{ min: 100, points: 2 }, { min: 50, points: 1 }] as const;

/** グレイズの回数がこの値以上なら得られる点 */
const GRAZE_POINTS = [{ min: 30, points: 2 }, { min: 10, points: 1 }] as const;

/** 点の合計の最大 */
export const MAX_RANK_POINTS = DAMAGE_POINTS[0].points + COMBO_POINTS[0].points + GRAZE_POINTS[0].points;

/** S と A に必要な点 */
export const S_RANK_POINTS = 6;
export const A_RANK_POINTS = 3;

/** クリアできなかったときに C になるステージの数 */
export const C_RANK_STAGES = 3;

/** ランクの判定。得点は難易度の倍率で変わるので使わず、遊びの内容だけで決める */
export function calculateRank({ stagesCleared, livesLost, maxCombo, grazeCount }: RankInput): RankResult {
  const damagePoints = DAMAGE_POINTS.find(({ max }) => livesLost <= max)?.points ?? 0;
  const comboPoints = COMBO_POINTS.find(({ min }) => maxCombo >= min)?.points ?? 0;
  const grazePoints = GRAZE_POINTS.find(({ min }) => grazeCount >= min)?.points ?? 0;
  const total = damagePoints + comboPoints + grazePoints;

  const decideRank = (): Rank => {
    if (stagesCleared < TOTAL_STAGES) return stagesCleared >= C_RANK_STAGES ? 'C' : 'D';
    if (total >= S_RANK_POINTS) return 'S';
    return total >= A_RANK_POINTS ? 'A' : 'B';
  };
  return { rank: decideRank(), damagePoints, comboPoints, grazePoints, total };
}

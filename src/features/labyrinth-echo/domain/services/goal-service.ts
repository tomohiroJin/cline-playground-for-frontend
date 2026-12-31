/**
 * 迷宮の残響 - GoalService（次に試すこと）
 *
 * まだ果たしていない目標を、条件の文章で1つだけ示す純粋関数群。
 */
import { ENDINGS } from '../constants/ending-defs';
import { DIFFICULTY } from '../constants/difficulty-defs';
import type { MetaState } from '../models/meta-state';
import type { UnlockDef } from '../models/unlock';

/** 結末を勧める順番。狙いやすいものから並べる */
const ENDING_ORDER: readonly string[] = [
  'perfect', 'scholar', 'battered', 'madness', 'iron', 'cursed',
  'hard_clear', 'abyss_clear', 'veteran', 'abyss_perfect', 'standard',
];

const goalOf = (endingId: string): string | undefined => ENDINGS.find(e => e.id === endingId)?.goal;

/** まだ1度も生還していない人への、最初の生還に向けた一歩 */
const firstEscapeGoal = (difficultyId: string | undefined): string =>
  difficultyId === 'easy'
    ? '第5層の扉まで進む。扉は、情報値を38より多く集めるか、体力か精神を6割より多く残していれば開く'
    : '探索者で生還する。迷宮の侵蝕がなく、受ける傷も浅い';

/** 次に試すことを1つ返す。結末をすべて見ていれば undefined */
export const nextGoal = (meta: MetaState, difficultyId: string | undefined): string | undefined => {
  if (meta.endings.length === 0) return firstEscapeGoal(difficultyId);
  const unseen = ENDING_ORDER.find(id => !meta.endings.includes(id));
  return unseen && goalOf(unseen);
};

/** 難易度クリア報酬の条件（難易度のクリアか、特定の結末） */
export const trophyGoal = ({ difficultyRequirement }: UnlockDef): string => {
  const difficulty = DIFFICULTY.find(d => d.id === difficultyRequirement);
  return difficulty ? `${difficulty.name}難度をクリアして解放` : `${goalOf(difficultyRequirement ?? '') ?? '特別な結末に到達する'}と解放`;
};

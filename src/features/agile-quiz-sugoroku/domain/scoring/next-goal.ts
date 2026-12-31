/**
 * 次に遊ぶときの目標（純粋関数）
 *
 * 結果画面に1つだけ出す。負債だけが足りなければ負債、そうでなければ1つ上の評価を目標にする。
 */
import type { ClassifyStats, Difficulty } from '../types';
import { GRADES } from '../constants';
import { classifyTeamType } from '../team';
import { DIFFICULTY_CONFIGS, calculateTotalScore } from './difficulty';
import { calculateStability } from './stability';

export interface NextGoalInput {
  /** 総合スコア（難易度のボーナス込み） */
  score: number;
  /** チームタイプの判定に使う成績 */
  team: ClassifyStats;
  /** 終えたスプリントの数 */
  sprintCount: number;
  totalCorrect: number;
  totalQuestions: number;
  difficulty: Difficulty;
}

/** 最も良いチームタイプ */
const BEST_TEAM_TYPE_ID = 'synergy';

/** 負債を減らすだけで最も良いチームタイプになるなら、減らす量を返す */
function findDebtToReduce({ team, sprintCount }: NextGoalInput): number | undefined {
  const isBestWith = (debt: number) =>
    classifyTeamType({ ...team, debt, stab: calculateStability(debt, sprintCount) }).id === BEST_TEAM_TYPE_ID;
  if (isBestWith(team.debt) || !isBestWith(0)) return undefined;
  let debt = team.debt;
  while (!isBestWith(debt)) debt -= 1;
  return team.debt - debt;
}

/** 1つ上の評価までの目標（最も高い評価なら undefined） */
function describeNextGrade(input: NextGoalInput): string | undefined {
  const { score, totalCorrect, totalQuestions, difficulty } = input;
  const next = [...GRADES].reverse().find(grade => grade.min > score);
  if (!next) return undefined;

  const shortage = next.min - score;
  const headline = `あと${Math.ceil(shortage)}点で ${next.grade} 評価`;
  // 正答率が 100% 上がったときの点数を、問題の数で割ったもの
  const pointsPerQuestion = calculateTotalScore(100, 0, Infinity, difficulty) / Math.max(1, totalQuestions);
  const questions = Math.ceil(shortage / pointsPerQuestion);
  return questions <= totalQuestions - totalCorrect
    ? `${headline}（正解をおよそ${questions}問ふやすと届く）`
    : headline;
}

/** 最も高い評価を取った人への、次の挑戦 */
function describeNextChallenge(difficulty: Difficulty): string {
  const index = DIFFICULTY_CONFIGS.findIndex(config => config.id === difficulty);
  const harder = DIFFICULTY_CONFIGS[index + 1];
  return harder ? `次は ${harder.name} で S 評価をめざそう` : '最高難易度で S 評価！ 次は全問正解をめざそう';
}

/** 次の目標を1つ決める */
export function getNextGoal(input: NextGoalInput): string {
  const debtToReduce = findDebtToReduce(input);
  if (debtToReduce !== undefined) return `負債をあと${debtToReduce}pt 減らせば「シナジーチーム」`;
  return describeNextGrade(input) ?? describeNextChallenge(input.difficulty);
}

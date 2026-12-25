/**
 * ゴールのときに両者が言うセリフを選ぶ
 */
import type { CharacterReaction, GoalReactions, RandomFn } from './types';

export type GoalReactionParams = {
  player: CharacterReaction;
  cpu: CharacterReaction;
  /** 得点した側 */
  scoredBy: 'player' | 'cpu';
  /** このゴールで試合が決まったか */
  isMatchOver: boolean;
};

const pick = (random: RandomFn, texts: readonly string[]): string => texts[Math.floor(random() * texts.length)];

/** 得点・失点のセリフを選ぶ。決着のゴールでは勝敗のセリフにする */
export const pickGoalReactions = (
  random: RandomFn,
  { player, cpu, scoredBy, isMatchOver }: GoalReactionParams
): GoalReactions => {
  const [happy, sad] = isMatchOver
    ? (['onWin', 'onLose'] as const)
    : (['onScore', 'onConcede'] as const);
  return scoredBy === 'player'
    ? { player: pick(random, player[happy]), cpu: pick(random, cpu[sad]) }
    : { player: pick(random, player[sad]), cpu: pick(random, cpu[happy]) };
};

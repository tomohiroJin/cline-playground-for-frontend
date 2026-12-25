/**
 * ゴールのときに両者が言うセリフを選ぶ
 */
import type { CharacterReaction, GoalReactions } from './types';

export type GoalReactionParams = {
  player: CharacterReaction;
  cpu: CharacterReaction;
  /** 得点した側 */
  scoredBy: 'player' | 'cpu';
  /** このゴールで試合が決まったか */
  isMatchOver: boolean;
};

const pick = (texts: readonly string[]): string => texts[Math.floor(Math.random() * texts.length)];

/** 得点・失点のセリフを選ぶ。決着のゴールでは勝敗のセリフにする */
export const pickGoalReactions = ({ player, cpu, scoredBy, isMatchOver }: GoalReactionParams): GoalReactions => {
  const [happy, sad] = isMatchOver
    ? (['onWin', 'onLose'] as const)
    : (['onScore', 'onConcede'] as const);
  return scoredBy === 'player'
    ? { player: pick(player[happy]), cpu: pick(cpu[sad]) }
    : { player: pick(player[sad]), cpu: pick(cpu[happy]) };
};

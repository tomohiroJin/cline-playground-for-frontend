/**
 * 試合のルール（フィールドと定数）を、遊び方に合わせて組み立てる
 */
import type { FieldConfig, GameMode } from './types';
import type { ChallengeModifier, ChallengeModifierName } from './daily-challenge';
import { PAIR_MATCH_GOAL_SIZES } from './config';
import { CONSTANTS, type GameConstants } from './constants';
import { createStageConstants } from './story-balance';

export type MatchRules = { field: FieldConfig; constants: GameConstants };

export type MatchRulesParams = {
  field: FieldConfig;
  gameMode: GameMode;
  /** ストーリーのステージ ID（ストーリー以外では使わない） */
  stageId?: string;
  /** デイリーチャレンジの特殊ルール */
  modifiers?: readonly ChallengeModifier[];
};

/** 特殊ルールごとの効果 */
const MODIFIER_EFFECTS: Record<ChallengeModifierName, (rules: MatchRules) => MatchRules> = {
  fastPuck: ({ field, constants }) => ({
    field,
    constants: { ...constants, RULES: { ...constants.RULES, PUCK_SPEED: 1.4 } },
  }),
  smallGoal: ({ field, constants }) => ({
    field: { ...field, goalSize: Math.round(field.goalSize * 0.65) },
    constants,
  }),
  manyItems: ({ field, constants }) => ({
    field,
    constants: {
      ...constants,
      TIMING: { ...constants.TIMING, ITEM_SPAWN: 2000 },
      RULES: { ...constants.RULES, MAX_ITEMS: 4 },
    },
  }),
  bigMallet: ({ field, constants }) => ({
    field,
    constants: { ...constants, RULES: { ...constants.RULES, MALLET_SCALE: 1.4 } },
  }),
  noItems: ({ field, constants }) => ({
    field,
    constants: { ...constants, RULES: { ...constants.RULES, MAX_ITEMS: 0 } },
  }),
};

/** 試合で使うフィールドと定数を決める */
export const createMatchRules = ({ field, gameMode, stageId, modifiers = [] }: MatchRulesParams): MatchRules => {
  const pairGoalSize = gameMode === '2v2-local' ? PAIR_MATCH_GOAL_SIZES[field.id] : undefined;
  const base: MatchRules = {
    field: pairGoalSize ? { ...field, goalSize: pairGoalSize } : field,
    constants: gameMode === 'story' && stageId ? createStageConstants(stageId) : CONSTANTS,
  };
  return modifiers.reduce((rules, { name }) => MODIFIER_EFFECTS[name](rules), base);
};

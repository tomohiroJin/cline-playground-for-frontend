import { MODS, STG } from './game-config';
import type { ModDef } from './types';

/** 練習モードで選んだ内容 */
export interface PracticeSetup {
  /** ステージ（0-indexed） */
  stage: number;
  /** 付ける修飾（無しは null） */
  mod: ModDef | null;
}

export const DEFAULT_PRACTICE: PracticeSetup = { stage: 0, mod: null };

/** 練習で選べるステージの数。本番で到達したところまで選べる */
export function practiceStageCount(bestStage: number): number {
  return Math.min(Math.max(bestStage, 1), STG.length);
}

const cycle = (index: number, dir: 1 | -1, length: number) => (index + dir + length) % length;

/** ステージを1つ進める（戻す）。端まで行ったら反対側へ回る */
export function cyclePracticeStage(setup: PracticeSetup, dir: 1 | -1, bestStage: number): PracticeSetup {
  return { ...setup, stage: cycle(setup.stage, dir, practiceStageCount(bestStage)) };
}

/** 修飾を1つ進める（戻す）。「なし」も選択肢に含む */
export function cyclePracticeMod(setup: PracticeSetup, dir: 1 | -1): PracticeSetup {
  const choices = [null, ...MODS];
  return { ...setup, mod: choices[cycle(choices.indexOf(setup.mod), dir, choices.length)] };
}

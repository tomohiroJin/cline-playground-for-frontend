/**
 * ストーリーのステージ定義と解放判定
 */
import type { Difficulty } from './types';

// ── ストーリー用の型定義 ────────────────────────────

// ダイアログ中の表情指定（省略時は 'normal'）
export type DialogueExpression = 'normal' | 'happy';

/** ダイアログ1行分 */
export type Dialogue = {
  characterId: string;
  text: string;
  expression?: DialogueExpression;
};

/** ステージ定義 */
export type StageDefinition = {
  id: string;
  chapter: number;
  stageNumber: number;
  name: string;
  characterId: string;
  fieldId: string;
  difficulty: Difficulty;
  winScore: number;
  preDialogue: Dialogue[];
  postWinDialogue: Dialogue[];
  postLoseDialogue: Dialogue[];
  backgroundId?: string;
  chapterTitle?: string;
  chapterSubtitle?: string;
  isChapterFinale?: boolean;
};

/** ストーリー進行データ */
export type StoryProgress = {
  clearedStages: string[];
};

// ── ステージ解放判定 ───────────────────────────────

/** 指定ステージが解放されているか判定する */
export const isStageUnlocked = (
  stageId: string,
  progress: StoryProgress,
  stages: StageDefinition[]
): boolean => {
  const idx = stages.findIndex(s => s.id === stageId);
  // ステージが見つからない場合は解放しない
  if (idx === -1) return false;
  // 最初のステージは常に解放
  if (idx === 0) return true;
  // 前のステージがクリア済みなら解放
  const prevStage = stages[idx - 1];
  return progress.clearedStages.includes(prevStage.id);
};

/**
 * ゲーム状態関連の型定義
 * 画面状態、ゲーム全体の状態、戦闘状態、評価、記録
 */

import { PlayerClass, type PlayerClassValue } from './player';
import type { StageNumber } from './stage';

/** ゲーム画面の状態 */
export const ScreenState = {
  TITLE: 'title',
  CLASS_SELECT: 'class_select',
  PROLOGUE: 'prologue',
  GAME: 'game',
  DYING: 'dying',
  GAME_OVER: 'game_over',
  // 5ステージ制で追加
  STAGE_CLEAR: 'stage_clear',
  STAGE_STORY: 'stage_story',
  STAGE_REWARD: 'stage_reward',
  FINAL_CLEAR: 'final_clear',
} as const;

export type ScreenStateValue = (typeof ScreenState)[keyof typeof ScreenState];

/** 戦闘の一時状態 */
export interface CombatState {
  lastAttackAt: number;
  lastDamageAt: number;
}

/** 評価ランク */
export const Rating = {
  S: 's',
  A: 'a',
  B: 'b',
  C: 'c',
  D: 'd',
} as const;

export type RatingValue = (typeof Rating)[keyof typeof Rating];

/** エピローグテキスト */
export interface EpilogueText {
  title: string;
  text: string;
  /** 複数段落の詳細テキスト。設定時は段階的にフェードイン表示する */
  paragraphs?: string[];
}

/** ゲーム記録 */
export interface GameRecord {
  time: number;
  rating: RatingValue;
  playerClass: PlayerClassValue;
  date: string;
  /** 5ステージ制で追加。無いものは、1ステージだけだった旧版の記録 */
  stagesCleared?: number;
  /** 5ステージの記録に置き換わった、旧版の記録 */
  legacy?: GameRecord;
}

/** 最も深くまで進んだ記録 */
export interface DeepestRecord {
  stage: StageNumber;
  level: number;
  killCount: number;
  /** 全ステージを突破したか */
  cleared: boolean;
  date: string;
}

/** 職業ごとに画面へ出す記録 */
export interface ClassBest {
  fastest?: GameRecord;
  deepest?: Pick<DeepestRecord, 'stage' | 'cleared'>;
}

/** ベスト記録（職業別） */
export interface BestRecords {
  [PlayerClass.WARRIOR]?: GameRecord;
  [PlayerClass.THIEF]?: GameRecord;
}

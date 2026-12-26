/**
 * 実績に関するドメイン型定義
 */

import type { SavedGameResult, GameHistoryEntry } from './game-result-types';

/** 実績のレア度 */
export type AchievementRarity = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

/** 実績定義 */
export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  rarity: AchievementRarity;
  /** 実績判定関数 */
  check: (context: AchievementContext) => boolean;
}

/** 通算の成績 */
export interface LifetimeTotals {
  /** 遊び終えた回数 */
  playCount: number;
  /** 累計正解数 */
  totalCorrect: number;
  /** これまでに出たチームタイプ */
  teamTypeIds: string[];
}

/** 実績判定に使用するコンテキスト */
export interface AchievementContext {
  /** 今回のゲーム結果 */
  result: SavedGameResult;
  /** スプリントごとの正答率 */
  sprintCorrectRates: number[];
  /** 過去の実績達成状況 */
  unlockedIds: string[];
  /** 過去のゲーム履歴（今回の分は含まない。残っているのは新しい10件まで） */
  history: GameHistoryEntry[];
  /** 前回までの通算の成績（今回の分は含まない） */
  pastTotals: LifetimeTotals;
  /** 現在時刻（テスト用に注入可能） */
  now: Date;
}

/** 実績の達成状況 */
export interface AchievementProgress {
  /** 達成済み実績IDと達成日時 */
  unlocked: Record<string, number>;
}

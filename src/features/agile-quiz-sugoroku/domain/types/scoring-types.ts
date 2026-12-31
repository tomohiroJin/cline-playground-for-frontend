/**
 * スコアリング・難易度に関するドメイン型定義
 */

/** 派生データ */
export interface DerivedStats {
  correctRate: number;
  averageSpeed: number;
  stability: number;
  sprintCorrectRates: number[];
}

/** グレード情報 */
export interface Grade {
  min: number;
  grade: string;
  color: string;
  label: string;
}

/** レーダーチャートデータ */
export interface RadarDataPoint {
  label: string;
  value: number;
}

/** 難易度レベル */
export type Difficulty = 'easy' | 'normal' | 'hard' | 'extreme';

/** 難易度設定 */
export interface DifficultyConfig {
  id: Difficulty;
  name: string;
  timeLimit: number;
  debtMultiplier: number;
  /** 緊急対応の発生確率への上乗せ */
  emergencyRateBonus: number;
  /** 緊急対応の発生確率に掛ける倍率（上乗せと上限の後に掛ける） */
  emergencyRateMultiplier: number;
  /** 負債の出る工程で1ミスしたときの、負債の最低値 */
  missDebtPenalty: number;
  gradeBonus: number;
  description: string;
}

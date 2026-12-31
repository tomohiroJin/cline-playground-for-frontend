/**
 * 調査地点と調査記録の型定義
 */
import type { StageNumber } from './stage';
import type { Position } from './world';

/** 調査地点の状態 */
export const SurveyState = {
  /** まだ調べていない（警報も鳴っていない） */
  UNTOUCHED: 'untouched',
  /** いま調べている */
  SURVEYING: 'surveying',
  /** 途中で離れた */
  PAUSED: 'paused',
  DONE: 'done',
} as const;

export type SurveyStateValue = (typeof SurveyState)[keyof typeof SurveyState];

export interface SurveyPoint extends Position {
  id: string;
  /** 進み具合（0〜1） */
  progress: number;
  state: SurveyStateValue;
}

/** 調査を終えると読める記録 */
export interface SurveyRecord {
  id: string;
  stage: StageNumber;
  text: string;
}

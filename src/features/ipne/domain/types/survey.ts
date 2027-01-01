/**
 * 調査地点と調査記録の型定義
 */
import type { StageNumber } from './stage';
import type { Position, TileTypeValue } from './world';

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
  /** 迷宮がまねた偽の地点か。触れると崩れ、敵だけが現れる */
  isDecoy?: boolean;
  /** 調べ始めたときに塞がった道。調べ終えるか、時間が来ると元に戻る */
  seal?: TileSeal;
}

/** 一時的に塞がった道 */
export interface TileSeal {
  tiles: readonly (Position & { original: TileTypeValue })[];
  /** 自然に開く時刻（ms） */
  until: number;
}

/** 調査を終えると読める記録 */
export interface SurveyRecord {
  id: string;
  stage: StageNumber;
  text: string;
}

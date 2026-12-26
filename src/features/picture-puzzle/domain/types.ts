import { GridPosition } from './geometry';

/** ランク */
export type PuzzleRank = '★★★' | '★★☆' | '★☆☆' | 'クリア';

/** ランクの優劣順序（大きいほど上位） */
const RANK_ORDER: Record<PuzzleRank, number> = {
  'クリア': 0,
  '★☆☆': 1,
  '★★☆': 2,
  '★★★': 3,
};

/** ランクを比較する。a が上位なら正、同位で 0、下位で負 */
export const compareRank = (a: PuzzleRank, b: PuzzleRank): number =>
  RANK_ORDER[a] - RANK_ORDER[b];

/** スコア計算結果 */
export interface PuzzleScore {
  totalScore: number;
  moveCount: number;
  elapsedTime: number;
  hintUsed: boolean;
  division: number;
  rank: PuzzleRank;
  /** 目安の手数 */
  standardMoves: number;
  /** 目安の時間（秒） */
  standardSeconds: number;
}

/** 画像サイズ */
export type ImageSize = { width: number; height: number };

/** パズルのピース情報 */
export type PuzzlePiece = {
  readonly id: number;
  readonly correctPosition: GridPosition;
  readonly currentPosition: GridPosition;
  readonly isEmpty: boolean;
};

/** テーマ識別子 */
export type ThemeId =
  | 'illustration-gallery'
  | 'world-scenery'
  | 'nostalgia'
  | 'sea-and-sky'
  | 'four-seasons'
  | 'mystery';

/** アンロック条件 */
export type UnlockCondition =
  | { type: 'always' }
  /** minDivision を指定すると、その分割数以上のクリアだけを数える */
  | { type: 'clearCount'; count: number; minDivision?: number }
  | { type: 'themesClear'; themeIds: ThemeId[] };

/** パズル画像定義 */
export interface PuzzleImage {
  id: string;
  filename: string;
  alt: string;
  themeId: ThemeId;
  hasVideo: boolean;
}

/** テーマ定義 */
export interface Theme {
  id: ThemeId;
  name: string;
  description: string;
  unlockCondition: UnlockCondition;
  images: PuzzleImage[];
}

/** ベストスコア記録（画像×難易度ごと） */
export interface PuzzleRecord {
  imageId: string;
  division: number;
  bestScore: number;
  bestRank: PuzzleRank;
  bestTime: number;
  bestMoves: number | null;
  clearCount: number;
  lastClearDate: string;
}

/**
 * 迷宮の残響 - 道（階層の入口で選ぶ行き先）の定義
 *
 * 選んだ道が、その階層で最初に出会うイベントの種別を決める。
 */

/** 道のID（イベント種別 tp と同じ名前） */
export type PathId = 'exploration' | 'encounter' | 'trap' | 'rest';

/** 道の定義 */
export interface PathDef {
  readonly id: PathId;
  readonly label: string;
  readonly icon: string;
  readonly color: string;
  /** 選ぶ前に見せる説明 */
  readonly hint: string;
  /** この道で出うるイベント種別 */
  readonly types: readonly string[];
  /** 道に入った時に得る情報値 */
  readonly infoGain: number;
  /** 道に入った時に失う精神（1 は残る） */
  readonly mnCost: number;
}

/** 罠の道に残された手がかり（危険の見返り） */
export const TRAP_PATH_INFO = 8;

/** 階層の入口で示す道の数 */
export const PATHS_PER_FLOOR = 2;

/** 道の一覧（表示順） */
export const PATHS: readonly PathDef[] = Object.freeze([
  { id: 'exploration', label: '探索の道', icon: '🔍', color: '#38bdf8', hint: '情報を得やすい。先人の残響もこの道に滲む', types: ['exploration', 'echo'], infoGain: 0, mnCost: 2 },
  { id: 'encounter', label: '遭遇の道', icon: '👁', color: '#fbbf24', hint: '何かがいる。得るものも失うものも相手次第', types: ['encounter', 'revenant'], infoGain: 0, mnCost: 2 },
  { id: 'trap', label: '罠の道', icon: '⚠', color: '#f87171', hint: '傷を負いやすいが、手がかりが残されている', types: ['trap'], infoGain: TRAP_PATH_INFO, mnCost: 0 },
  { id: 'rest', label: '安息の道', icon: '🌙', color: '#4ade80', hint: '体力や精神を癒しやすい', types: ['rest'], infoGain: 0, mnCost: 4 },
]);

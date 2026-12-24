/**
 * ゲームフェーズのステートマシン定義
 */

/** ゲームフェーズの明示的定義 */
export type GamePhase =
  | 'title'
  | 'diff'
  | 'how'
  | 'tree'
  | 'biome'
  | 'evo'
  | 'battle'
  | 'awakening'
  | 'prefinal'
  | 'endless_checkpoint'
  | 'ally_revive'
  | 'event'
  | 'over'
  | 'stats'
  | 'achievements'
  | 'challenge'
  | 'totem'
  | 'keystone';


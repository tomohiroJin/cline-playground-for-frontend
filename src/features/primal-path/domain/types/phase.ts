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

/** ランの進行中にあたるフェーズ */
const RUN_PHASES: ReadonlySet<GamePhase> = new Set<GamePhase>([
  'biome', 'evo', 'battle', 'awakening', 'prefinal',
  'endless_checkpoint', 'ally_revive', 'event', 'keystone',
]);

/** ランの進行中か（開始前の選択画面・結果画面・メニューは含まない） */
export function isRunPhase(phase: GamePhase): boolean {
  return RUN_PHASES.has(phase);
}


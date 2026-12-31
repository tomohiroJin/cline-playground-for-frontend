/**
 * 迷宮の残響 - Ending 値オブジェクト
 *
 * エンディング定義を表現する値オブジェクト。
 */
import type { Player } from './player';
import type { LogEntry } from './game-state';
import type { DifficultyId } from './difficulty';

/** エンディング定義 */
export interface EndingDef {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  readonly cond: (player: Player, log: LogEntry[], diff: { readonly id: DifficultyId | string } | null) => boolean;
  readonly color: string;
  readonly icon: string;
  readonly bonusKp: number;
  readonly gradient: string;
  /** まだ見ていない時に記録画面で見せる手がかり（到達の窓が狭い結末だけに付ける） */
  readonly hint?: string;
  /** この結末に至る条件（題名は明かさない）。終わりの画面で次の目標として見せる */
  readonly goal?: string;
}

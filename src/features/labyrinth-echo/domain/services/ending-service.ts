/**
 * 迷宮の残響 - EndingService（エンディング判定サービス）
 *
 * エンディング判定を提供する純粋関数群。
 * definitions.ts から抽出。
 */
import { ENDINGS } from '../constants/ending-defs';
import type { EndingDef } from '../models/ending';
import type { Player } from '../models/player';
import type { LogEntry } from '../models/game-state';

/** 旧互換用の難易度型 */
interface DifficultyLike {
  readonly id: string;
}

/**
 * 脱出時のプレイヤー状態からエンディングを決定する
 * 最初にマッチしたエンディングが優先される
 * @pre player.hp > 0 && player.mn > 0
 */
export const determineEnding = (
  player: Player,
  log: LogEntry[],
  diff: DifficultyLike | null,
): EndingDef => {
  for (const e of ENDINGS) {
    if (e.cond(player, log, diff)) return e;
  }
  return ENDINGS[ENDINGS.length - 1];
};

/**
 * ボス戦演出
 *
 * ボス登場WARNING、HP残量オーラ、撃破演出を管理する。
 */

import { Enemy, EnemyType, EnemyTypeValue } from '../../domain/types/enemy';
import { Position } from '../../domain/types/world';
import { manhattanDistance } from '../../domain/services/geometry-service';

// ===== WARNING 演出 =====

/** WARNING 演出の持続時間（ms） */
export const BOSS_WARNING_DURATION = 1200;

/** ボス検知距離（タイル） */
export const BOSS_DETECTION_RANGE = 5;

/** ボスとして扱う敵タイプ */
const BOSS_TYPES: ReadonlySet<EnemyTypeValue> = new Set([
  EnemyType.BOSS,
  EnemyType.MINI_BOSS,
  EnemyType.MEGA_BOSS,
]);

/** WARNING演出の状態 */
export interface BossWarningState {
  isActive: boolean;
  startTime: number;
  /** 発火済みボスID一覧（同じボスには1回のみ） */
  triggeredBossIds: string[];
}

/** WARNING演出フェーズ */
export type WarningPhase = 'darken' | 'text' | 'fadeout' | 'done';

/**
 * 初期WARNING状態を生成する
 */
export function createBossWarningState(): BossWarningState {
  return { isActive: false, startTime: 0, triggeredBossIds: [] };
}

/**
 * 指定のボス敵に対してWARNINGを発火すべきか判定する
 */
export function shouldTriggerWarning(
  state: BossWarningState,
  enemy: Enemy,
  playerX: number,
  playerY: number
): boolean {
  // ボスタイプでなければ対象外
  if (!BOSS_TYPES.has(enemy.type)) return false;

  // 発火済みなら対象外
  if (state.triggeredBossIds.includes(enemy.id)) return false;

  // マンハッタン距離でチェック
  const distance = manhattanDistance(enemy, { x: playerX, y: playerY });
  return distance <= BOSS_DETECTION_RANGE;
}

/**
 * WARNING演出の現在フェーズを返す
 */
export function getWarningPhase(elapsed: number): WarningPhase {
  if (elapsed < 200) return 'darken';
  if (elapsed < 1000) return 'text';
  if (elapsed < 1200) return 'fadeout';
  return 'done';
}

// ===== ボス戦の範囲 =====

/**
 * 戦っている最中のボスの ID を更新する
 *
 * WARNING と同じ距離まで近づくと始まり、倒すか、ボスの追跡範囲の外へ出ると終わる。
 */
export function updateEngagedBosses(engagedIds: readonly string[], enemies: Enemy[], player: Position): string[] {
  return enemies
    .filter(enemy => {
      if (!BOSS_TYPES.has(enemy.type) || enemy.hp <= 0) return false;
      const range = engagedIds.includes(enemy.id)
        ? enemy.chaseRange ?? BOSS_DETECTION_RANGE
        : BOSS_DETECTION_RANGE;
      return manhattanDistance(enemy, player) <= range;
    })
    .map(enemy => enemy.id);
}

// ===== HP残量オーラ =====

/** ボスオーラ設定 */
export interface BossAuraConfig {
  /** 脈動周期（ms） */
  pulsePeriod: number;
  /** 最小alpha */
  alphaMin: number;
  /** 最大alpha */
  alphaMax: number;
  /** 微シェイクを行うか */
  hasShake: boolean;
}

/**
 * ボスのHP比率に応じたオーラ設定を返す
 *
 * @param hpRatio - HP / maxHp（0.0〜1.0）
 * @returns 演出設定。50%超の場合は undefined
 */
export function getBossAuraConfig(
  hpRatio: number
): BossAuraConfig | undefined {
  if (hpRatio > 0.5) return undefined;

  if (hpRatio <= 0.25) {
    return {
      pulsePeriod: 400,
      alphaMin: 0.2,
      alphaMax: 0.5,
      hasShake: true,
    };
  }

  return {
    pulsePeriod: 800,
    alphaMin: 0.1,
    alphaMax: 0.3,
    hasShake: false,
  };
}

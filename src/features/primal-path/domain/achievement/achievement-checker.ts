/**
 * 実績チェッカーインターフェース
 *
 * Strategy パターンにより、新しい実績条件の追加を
 * 既存コードの修正なしで実現する（OCP準拠）。
 */
import type { AchievementCondition } from '../types/achievement';
import type { AggregateStats, RunStats } from '../types/stats';

/** 実績チェッカーインターフェース */
export interface AchievementChecker {
  /** 条件を満たしているか判定する */
  check(condition: AchievementCondition, stats: AggregateStats, currentRun: RunStats): boolean;
}


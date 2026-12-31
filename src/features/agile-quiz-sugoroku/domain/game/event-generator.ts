/**
 * スプリントイベント生成（純粋関数）
 *
 * 旧 game-logic.ts の makeEvents を純粋化。
 * 乱数は randomFn で受け取る。
 */
import { Difficulty, GameEvent } from '../types';
import { CONFIG, EVENTS, EMERGENCY_EVENT } from '../constants';
import { getDifficultyConfig } from '../scoring/difficulty';

/** スプリントで緊急対応が起きる確率（最初のスプリントでは起きない） */
export function getEmergencyRate(
  sprintNumber: number,
  debt: number,
  difficulty: Difficulty = 'normal',
): number {
  if (sprintNumber <= 0) return 0;
  const { base, debtMultiplier, maxProbability } = CONFIG.emergency;
  const { emergencyRateBonus, emergencyRateMultiplier } = getDifficultyConfig(difficulty);
  return Math.min(maxProbability, base + debt * debtMultiplier + emergencyRateBonus) * emergencyRateMultiplier;
}

/** スプリントイベントを生成（緊急対応の発生判定含む） */
export function createEvents(
  sprintNumber: number,
  debt: number,
  randomFn: () => number,
  difficulty: Difficulty = 'normal',
): GameEvent[] {
  const events = [...EVENTS];

  // 2スプリント目以降で緊急対応が発生する可能性
  if (sprintNumber > 0 && randomFn() < getEmergencyRate(sprintNumber, debt, difficulty)) {
    // ランダムな位置（2〜4番目）の工程と差し替える
    const { minPosition, maxPosition } = CONFIG.emergency;
    const position = minPosition + Math.floor(randomFn() * (maxPosition - minPosition));
    events[position] = { ...EMERGENCY_EVENT };
  }

  return events;
}

/**
 * マスの列に見せるイベント
 *
 * まだ番が来ていない緊急対応は、差し替える前の工程として見せ、来ることを先に知らせない。
 */
export function getVisibleEvents(events: readonly GameEvent[], currentIndex: number): GameEvent[] {
  return events.map((event, index) =>
    event.id === EMERGENCY_EVENT.id && index > currentIndex ? EVENTS[index] : event);
}

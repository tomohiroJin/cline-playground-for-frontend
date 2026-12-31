// ============================================================================
// Deep Sea Interceptor - Enemy エンティティ
// ============================================================================

import { STAGGER_DURATION_MS, STAGGER_FREEZE_MS } from './constants';
import type { Enemy, EnemyType } from './types';

/** ボス判定（boss, boss1〜boss5） */
export const isBossType = (type: EnemyType): boolean =>
  type === 'boss' || (type.startsWith('boss') && !type.startsWith('midboss'));

/** ミッドボス判定（midboss1〜midboss5） */
export const isMidbossType = (type: EnemyType): boolean =>
  type.startsWith('midboss');

/** エンティティからのボス判定 */
export const isBoss = (e: { enemyType: EnemyType }): boolean =>
  isBossType(e.enemyType);

/** エンティティからのミッドボス判定 */
export const isMidboss = (e: { enemyType: EnemyType }): boolean =>
  isMidbossType(e.enemyType);

const isWithinStagger = ({ staggeredAt }: Enemy, now: number, duration: number): boolean =>
  staggeredAt !== undefined && now - staggeredAt < duration;

/** 溜めた一撃でひるんでいて、連射の弾が強く効くか */
export const isStaggered = (e: Enemy, now: number): boolean => isWithinStagger(e, now, STAGGER_DURATION_MS);

/** ひるんだ直後で、動きと射撃が止まっているか */
export const isStaggerFrozen = (e: Enemy, now: number): boolean => isWithinStagger(e, now, STAGGER_FREEZE_MS);

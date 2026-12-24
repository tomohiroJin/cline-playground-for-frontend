// ============================================================================
// Deep Sea Interceptor - Enemy エンティティ
// ============================================================================

import type { EnemyType } from '../../types';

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

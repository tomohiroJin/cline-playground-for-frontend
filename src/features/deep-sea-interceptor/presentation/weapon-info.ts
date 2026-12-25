// ============================================================================
// Deep Sea Interceptor - 武器の表示情報
// ============================================================================

import type { WeaponType } from '../domain/types';

/** 武器情報 */
export const WEAPON_INFO: Record<WeaponType, { name: string; description: string }> = {
  torpedo: { name: 'トーピード', description: 'バランス型の魚雷' },
  sonarWave: { name: 'ソナーウェーブ', description: '近距離特化の音波' },
  bioMissile: { name: 'バイオミサイル', description: 'ホーミング型の生体弾' },
};

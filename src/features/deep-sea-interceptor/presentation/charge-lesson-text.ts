// ============================================================================
// Deep Sea Interceptor - 溜めた一撃の教え方（縦に並ぶ敵が出たとき）
// ============================================================================

import type { WeaponType } from '../domain/types';

const CHARGE_LESSONS: Record<WeaponType, string> = {
  torpedo: '縦に並んだ敵をまとめて貫ける',
  sonarWave: '全方向の敵をまとめて貫ける',
  bioMissile: '敵を追う弾を5発まとめて撃てる',
};

/** 今の武器と操作のしかたに合わせた説明（2行） */
export const describeChargeLesson = (weapon: WeaponType, isTouch: boolean): readonly [string, string] =>
  [`${isTouch ? 'CHARGE' : 'X'} を押し続けて離すと`, CHARGE_LESSONS[weapon]];

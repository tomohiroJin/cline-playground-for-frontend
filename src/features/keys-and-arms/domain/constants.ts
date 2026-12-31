/**
 * KEYS & ARMS — ゲーム定数
 * 純粋なデータのみ。ロジックや副作用なし。
 */
import type { Position, RoomNavigation } from './types/layout';
import type { ParticleSpawnParams } from './types/particles';

/* ================================================================
   DISPLAY CONSTANTS
   ================================================================ */
export const W = 440;
export const H = 340;
export const TICK_RATE = 30;
export const TICK_MS = 1000 / TICK_RATE;

/* ================================================================
   GAMEPLAY CONSTANTS
   ================================================================ */
/** ヒットストップフレーム数 */
export const HIT_STOP = { LIGHT: 2, MEDIUM: 3, HEAVY: 4 } as const;
/** トランジション総フレーム数 */
export const TRANSITION_TOTAL = 56;
/** トランジション中間点（ステージ init 実行タイミング） */
export const TRANSITION_MID = TRANSITION_TOTAL / 2;
/** 切替画面で要点を読ませるために止めるティック数（2.5秒） */
export const TIP_HOLD = 75;
/** 勝利演出後の遷移フレーム数（洞窟・草原） */
export const VICTORY_TIMER = 120;
/** 勝利演出後の遷移フレーム数（ボス） */
export const BOSS_VICTORY_TIMER = 150;
/** ビートパルス持続フレーム数 */
export const BEAT_PULSE_DURATION = 6;
/** ダメージフラッシュ持続フレーム数 */
export const HURT_FLASH_DURATION = 10;
/** 画面振動持続フレーム数 */
export const SHAKE_DURATION = 8;
/** シールド獲得に必要なキル数間隔 */
export const SHIELD_KILL_INTERVAL = 5;
/** ボス腕本数・台座数 */
export const BOSS_ARM_COUNT = 6;
/** 腕の最大段階数 */
export const ARM_MAX_STAGE = 6;
/** 反撃（↓）が届く腕の段階 */
export const ARM_COUNTER_STAGE = 3;

/* ================================================================
   PARTICLE PRESETS — パーティクル生成プリセット
   x, y は呼び出し時に指定するため含まない
   ================================================================ */
/** パーティクルプリセット型（x, y は呼び出し時に指定） */
export type ParticlePreset = Omit<ParticleSpawnParams, 'x' | 'y'>;

/** 洞窟: 歩行時の土埃 */
export const PARTICLE_STEP_DUST: ParticlePreset = { n: 4, vxSpread: .6, vySpread: .4, vyBase: -.4, life: 12, s: 1.5 };
/** ボス: カウンター攻撃 */
export const PARTICLE_COUNTER: ParticlePreset = { n: 8, vxSpread: 1.5, vySpread: 1.2, vyBase: -1.5, life: 12, s: 3, gravity: .1 };
/** ボス: 宝石盗み */
export const PARTICLE_STEAL: ParticlePreset = { n: 8, vxSpread: 1.2, vySpread: 1.2, vyBase: -1.5, life: 14, s: 3, gravity: .1 };
/** ボス: シールド破壊 */
export const PARTICLE_SHIELD_BREAK: ParticlePreset = { n: 6, vxSpread: 1.5, vySpread: 1, vyBase: -1, life: 12, s: 3, gravity: .1 };

/* ================================================================
   CAVE LAYOUT CONSTANTS
   ================================================================ */
export const L1T = 38, L1B = 100, L2T = 130, L2B = 192, L3T = 222, L3B = 278;
export const SHL = 208, SHR = 232;
export const KY1 = L1T + 16, KY2 = L2T + 16, KY3 = L3T + 14;
export const POS: Position[] = [
  { x: 34, y: KY1 }, { x: 125, y: KY1 }, { x: 220, y: KY1 }, { x: 315, y: KY1 }, { x: 406, y: KY1 },
  { x: 34, y: KY2 }, { x: 125, y: KY2 }, { x: 220, y: KY2 }, { x: 315, y: KY2 }, { x: 406, y: KY2 }, { x: 220, y: KY3 }
];
export const NAV: RoomNavigation[] = [
  { r: 1 }, { l: 0, r: 2 }, { l: 1, r: 3, d: 7 }, { l: 2, r: 4 }, { l: 3 },
  { r: 6 }, { l: 5, r: 7 }, { l: 6, r: 8, u: 2, d: 10 }, { l: 7, r: 9 }, { l: 8 }, { u: 7 }
];
export const ROOM_NAMES = ['ENTRANCE', 'TUNNEL', 'SHAFT', 'CHASM', 'BAT NEST', 'MIMIC DEN', 'LOW PASS', 'SHAFT', 'BOULDER', 'CAGE ROOM', 'THE DOOR'];

/* ================================================================
   PRAIRIE LAYOUT CONSTANTS
   ================================================================ */
export const GRS_LY = [56, 138, 220];
export const GRS_EX = [52, 130, 208, 286];

/* ================================================================
   BOSS LAYOUT CONSTANTS
   ================================================================ */
export const BOS_CX = 220, BOS_CY = 132, BOS_R = 90;
export const SAFE_X = 220, SAFE_Y = 282;
export const PED_ANG: number[] = [];
export const PED_POS: Position[] = [];
for (let i = 0; i < 6; i++) {
  const a = -Math.PI / 2 + i * Math.PI / 3;
  PED_ANG.push(a);
  PED_POS.push({ x: BOS_CX + Math.cos(a) * BOS_R, y: BOS_CY + Math.sin(a) * BOS_R });
}

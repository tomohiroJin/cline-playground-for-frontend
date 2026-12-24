/**
 * エフェクトシステム型定義
 *
 * 視覚エフェクトの統一管理に使用する型を定義する。
 */

/** エフェクトの種類 */
export const EffectType = {
  ATTACK_HIT: 'attack_hit',
  DAMAGE: 'damage',
  TRAP_DAMAGE: 'trap_damage',
  TRAP_SLOW: 'trap_slow',
  TRAP_TELEPORT: 'trap_teleport',
  ITEM_PICKUP: 'item_pickup',
  LEVEL_UP: 'level_up',
  BOSS_KILL: 'boss_kill',
  ENEMY_ATTACK: 'enemy_attack',
  SCREEN_SHAKE: 'screen_shake',
  LOW_HP_WARNING: 'low_hp_warning',
  STAGE_CLEAR: 'stage_clear',
  ENEMY_DEATH: 'enemy_death',
} as const;

export type EffectTypeValue = (typeof EffectType)[keyof typeof EffectType];

/** パーティクル */
export interface Particle {
  /** X座標 */
  x: number;
  /** Y座標 */
  y: number;
  /** X方向速度（px/秒） */
  vx: number;
  /** Y方向速度（px/秒） */
  vy: number;
  /** サイズ（px） */
  size: number;
  /** 色 */
  color: string;
  /** 透明度（0.0〜1.0） */
  alpha: number;
  /** 残りライフ（0.0〜1.0） */
  life: number;
  /** ライフ減衰率（秒あたり） */
  decay: number;
}

/** ゲームエフェクト */
export interface GameEffect {
  /** 一意識別子 */
  id: string;
  /** エフェクト種類 */
  type: EffectTypeValue;
  /** X座標（ワールド座標） */
  x: number;
  /** Y座標（ワールド座標） */
  y: number;
  /** 開始時刻（ミリ秒） */
  startTime: number;
  /** 持続時間（ミリ秒） */
  duration: number;
  /** パーティクル配列 */
  particles: Particle[];
  /** リングエフェクト用（レベルアップ） */
  ringRadius?: number;
  /** リングエフェクト最大半径 */
  ringMaxRadius?: number;
  /** 画面フラッシュ用（ボス撃破） */
  flashAlpha?: number;
  /** 画面シェイク強度 (px) */
  shakeIntensity?: number;
  /** 画面シェイク減衰率（秒あたり） */
  shakeDecay?: number;
  /** 画面シェイクの方向（省略時は無方向振動） */
  shakeDirection?: { x: number; y: number };
  /** 低HP警告パルスの位相 (0.0〜2π) */
  pulsePhase?: number;
  /** 画面フラッシュの色（レベルアップ演出用） */
  flashColor?: string;
}

/** addEffect のオプション引数 */
export interface EffectOptions {
  /** 敵攻撃エフェクトのバリエーション */
  variant?: 'melee' | 'ranged' | 'boss';
  /** ダメージ量（シェイク強度計算用） */
  damage?: number;
  /** ステージ番号（ステージクリアエフェクト用） */
  stageNumber?: number;
  /** パワーレベル（攻撃ヒットスケーリング用） */
  powerLevel?: number;
  /** 敵タイプ（敵撃破エフェクト用） */
  enemyType?: import('../../domain/types/enemy').EnemyTypeValue;
  /** コンボ倍率（パーティクル数増加用） */
  comboMultiplier?: number;
  /** アイテム種類（アイテム取得エフェクト用） */
  itemType?: import('../../domain/types/items').ItemTypeValue;
  /** 画面シェイクの方向（ヒット方向。省略時は無方向） */
  shakeDirection?: { x: number; y: number };
}

/** エフェクト設定 */
export interface EffectConfig {
  /** パーティクル数 */
  particleCount: number;
  /** 持続時間（ミリ秒） */
  duration: number;
  /** パーティクルの色配列 */
  colors: string[];
  /** パーティクルの速度範囲（px/秒） */
  speedMin: number;
  speedMax: number;
  /** パーティクルのサイズ範囲（px） */
  sizeMin: number;
  sizeMax: number;
  /** 重力（Y方向加速度、px/秒^2） */
  gravity?: number;
}

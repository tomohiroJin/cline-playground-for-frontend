import type { EnemyType } from '../../domain/types';

/** 影の者の種類ごとの見た目 */
export interface EnemyLook {
  /** 目の色 */
  readonly eye: string;
  /** 輪郭の煙の色 */
  readonly rim: string;
  readonly opacity: number;
  /** 全体の大きさ（横・縦） */
  readonly scale: readonly [number, number];
}

export const ENEMY_LOOK: Record<EnemyType, EnemyLook> = {
  // 追跡型: 天井に届きそうな背丈の、赤い目の影
  chaser: { eye: '#ff3a1c', rim: '#5a1a12', opacity: 1, scale: [1, 1.12] },
  // 徘徊型: 向こうが透ける、青白い影
  wanderer: { eye: '#cfe4ff', rim: '#7f9fd8', opacity: 0.5, scale: [0.85, 0.98] },
  // テレポート型: 輪郭が紫に裂ける影
  teleporter: { eye: '#f06bff', rim: '#8a2fd0', opacity: 0.85, scale: [0.9, 1.05] },
};

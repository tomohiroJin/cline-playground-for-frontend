/**
 * 職業技の型定義
 */
import type { Position } from './world';

export const SkillKind = {
  WHIRLWIND: 'whirlwind',
  SHADOW_RUN: 'shadow_run',
} as const;

export type SkillKindValue = (typeof SkillKind)[keyof typeof SkillKind];

/** 出した技の見た目に要る情報 */
export interface SkillEffect {
  kind: SkillKindValue;
  /** 攻撃が届いたマス */
  tiles: readonly Position[];
  /** 技の前と後の位置（旋風斬りは同じ） */
  from: Position;
  to: Position;
  startedAt: number;
  until: number;
}

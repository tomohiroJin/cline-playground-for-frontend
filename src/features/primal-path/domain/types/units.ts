/**
 * ユニット（味方・敵）の型定義
 */
import type { CivType } from './common';

/** 味方テンプレート */
export interface AllyTemplate {
  readonly n: string;
  readonly hp: number;
  readonly atk: number;
  readonly t: CivType;
  readonly h?: number;
  readonly tk?: number;
}

/** 味方 (実行時) */
export interface Ally {
  n: string;
  hp: number;
  mhp: number;
  atk: number;
  t: CivType;
  a: number;
  h?: number;
  tk?: number;
  /** 最大HPに反映済みのシナジー分（二重に足さないための控え） */
  synHp?: number;
}

/** 敵の個性 */
export type EnemyTrait = 'shell' | 'fireproof' | 'flurry' | 'evasive';

/** 1ウェーブ分の敵の指定（foe は登録順の番号） */
export interface WaveSlot {
  readonly foe: number;
  readonly elite: boolean;
}

/** 敵テンプレート */
export interface EnemyTemplate {
  readonly n: string;
  readonly hp: number;
  readonly atk: number;
  readonly def: number;
  readonly bone: number;
  readonly trait?: EnemyTrait;
}

/** 敵 (実行時) */
export interface Enemy {
  n: string;
  hp: number;
  mhp: number;
  atk: number;
  def: number;
  bone: number;
  trait?: EnemyTrait;
  /** 精鋭か */
  elite?: boolean;
  /** ボスか（true のとき1ターンの被ダメージに上限が掛かり一撃で倒せない） */
  boss?: boolean;
  /**
   * ボスの装甲（残量 > 0 の間は本体HPを削れず、ダメージは装甲を削る。0でブレイク）。
   * 装甲を削り切るターンのみ、装甲を超えた余剰（per-turn 上限内）が本体HPへ通る。
   */
  armor?: number;
}

/**
 * ステージ関連の型定義
 * ステージ設定、ギミック配置、報酬、ストーリー
 */

import type { EnemyTypeValue } from './enemy';
import type { MazeConfig } from './world';

/** ステージ番号（1〜5） */
export type StageNumber = 1 | 2 | 3 | 4 | 5;

/** 戦略的配置パターンの制限数 */
export interface StrategicPatternLimits {
  shortcutBlock: number;
  trickWall: number;
  secretPassage: number;
  corridorBlock: number;
}

/** ギミック配置設定 */
export interface GimmickPlacementConfig {
  trapCount: number;
  trapRatio: {
    damage: number;
    slow: number;
    teleport: number;
  };
  wallCount: number;
  wallRatio: {
    breakable: number;
    passable: number;
    invisible: number;
  };
  patternLimits?: StrategicPatternLimits;
}

/**
 * 層ごとの仕掛け
 *
 * decoy: まねた光（偽の調査地点）が混じる / seal: 調べ始めると周りの道が塞がる /
 * pulse: 壁の脈が光る間、敵が速くなり、調査も速く進む
 */
export type LayerFeature = 'decoy' | 'seal' | 'pulse';

/** ステージ設定 */
export interface StageConfig {
  /** ステージ番号 */
  stage: StageNumber;
  /** ステージ名（表示用） */
  name: string;
  /** 迷路設定 */
  maze: MazeConfig;
  /** 敵配置数 */
  enemies: {
    patrol: number;
    charge: number;
    ranged: number;
    specimen: number;
    miniBoss: number;
  };
  /** 敵スケーリング倍率 */
  scaling: {
    hp: number;
    /** ゴールの部屋の番人の体力だけに掛ける倍率 */
    bossHp: number;
    damage: number;
    speed: number;
  };
  /** ギミック配置 */
  gimmicks: GimmickPlacementConfig;
  /** 調査地点の数と、警報で現れる敵 */
  survey: {
    points: number;
    reinforcements: { min: number; max: number; types: readonly EnemyTypeValue[] };
  };
  /** このステージでのレベル上限 */
  maxLevel: number;
  /** ボスタイプ（通常 or メガ） */
  bossType: 'boss' | 'mega_boss';
  /** ゴールの部屋の番人の呼び名と、構えの長さの順番（ms） */
  guardian: { name: string; windupPattern: readonly number[] };
  /** その層だけの仕掛け */
  feature?: LayerFeature;
  /** 鍵を迷宮に置かず、番人を倒したときだけ手に入るようにするか */
  isKeyHeldByGuardian?: boolean;
}

/** ステージ報酬の種類 */
export type StageRewardType =
  | 'max_hp'
  | 'attack_power'
  | 'attack_range'
  | 'move_speed'
  | 'attack_speed'
  | 'heal_bonus';

/** ステージ報酬履歴 */
export interface StageRewardHistory {
  stage: StageNumber;
  reward: StageRewardType;
}

/** 物語の1場面（絵1枚と本文） */
export interface StorySceneSlide {
  title: string;
  lines: readonly string[];
  /** 画像キー（画像レジストリ参照） */
  imageKey: string;
  /** 三人の記録から分かる過去の場面か */
  fromRecords?: boolean;
}

/** ひと続きの物語 */
export interface StoryScene {
  id: string;
  slides: readonly StorySceneSlide[];
  /** 最後の場面に添える知らせ */
  note?: string;
}

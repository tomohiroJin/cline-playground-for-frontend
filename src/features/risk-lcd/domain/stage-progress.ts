import type { RuntimeStageConfig, StageConfig, ModDef } from './types';
import { STG } from './game-config';

/**
 * ステージクリア判定
 *
 * 事後条件: cycle >= stageConfig.cy のとき true
 */
export function isStageCleared(cycle: number, stageConfig: RuntimeStageConfig): boolean {
  return cycle >= stageConfig.cy;
}

/** EXTRA が1段進むごとに、1サイクルの長さへ掛ける値 */
const EXTRA_SPEED_RATE = 0.93;
/** EXTRA が1段進むごとに増える、同時障害の確率 */
const EXTRA_DOUBLE_CHANCE = 0.08;

/** EXTRA の何段目か。本編なら 0 */
export function extraLevel(stage: number, lastStage: number): number {
  return Math.max(0, stage - lastStage);
}

/** ステージの短い表示名（ST5、EX1 など） */
export function stageLabel(stage: number, lastStage: number): string {
  const level = extraLevel(stage, lastStage);
  return level > 0 ? `EX${level}` : `ST${stage + 1}`;
}

/** createStageConfig のパラメータ */
export interface CreateStageConfigParams {
  /** ステージ番号（0-indexed） */
  stageIndex: number;
  /** ステージ定義配列（省略時はデフォルトの STG を使用） */
  stages?: readonly StageConfig[];
  /** ランの最後のステージ（0-indexed）。これを超えた分が EXTRA になる。省略時は EXTRA なし */
  lastStage?: number;
  /** モディファイア（あれば適用） */
  modifier?: ModDef;
}

/**
 * ステージ設定を生成する
 *
 * ステージ定義をコピーし、モディファイアがあれば適用する。
 * EXTRA は最後のステージを元に、段が進むほど速く、同時障害を多くする。
 */
export function createStageConfig(params: CreateStageConfigParams): RuntimeStageConfig {
  const { stageIndex, stages = STG, lastStage, modifier } = params;

  const baseIndex = Math.min(stageIndex, lastStage ?? stageIndex, stages.length - 1);
  const level = lastStage === undefined ? 0 : extraLevel(stageIndex, lastStage);
  const cfg: RuntimeStageConfig = { ...stages[baseIndex] };

  if (level > 0) {
    cfg.spd = Math.floor(cfg.spd * EXTRA_SPEED_RATE ** level);
    cfg._dblChance = EXTRA_DOUBLE_CHANCE * level;
    cfg.si = 2;
    cfg.fk = true;
  }

  if (modifier) {
    modifier.fn(cfg);
  }

  return cfg;
}

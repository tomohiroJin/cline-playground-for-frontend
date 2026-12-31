// キャンペーン難易度（spec §3.2 / Phase 3.2）
//
// NORMAL: カタログの値のまま
// HARD: 持ち時間 0.9x、ランクの基準 0.95x。車の速さは NORMAL と同じなので、
//       これより縮めると、内側を攻めて滑らせても金に届かないコースが出る

import type { Stage } from './stage';
import { assertValidStage } from './stage';

export type CampaignDifficulty = 'NORMAL' | 'HARD';

export interface DifficultyMultipliers {
  readonly initialTime: number;
  readonly goldRankTime: number;
  readonly silverRankTime: number;
}

const NORMAL_MULTIPLIERS: DifficultyMultipliers = {
  initialTime: 1.0,
  goldRankTime: 1.0,
  silverRankTime: 1.0,
};

const HARD_MULTIPLIERS: DifficultyMultipliers = {
  initialTime: 0.9,
  goldRankTime: 0.95,
  silverRankTime: 0.95,
};

const TABLE: Record<CampaignDifficulty, DifficultyMultipliers> = {
  NORMAL: NORMAL_MULTIPLIERS,
  HARD: HARD_MULTIPLIERS,
};

export const getMultipliers = (d: CampaignDifficulty): DifficultyMultipliers => TABLE[d];

/**
 * 難易度を適用したステージを返す（純粋関数）。
 * NORMAL の場合は元ステージを返す（恒等関数）。
 */
export const applyDifficulty = (stage: Stage, difficulty: CampaignDifficulty): Stage => {
  if (difficulty === 'NORMAL') return stage;
  const m = getMultipliers(difficulty);
  const adjusted: Stage = {
    ...stage,
    initialTimeSec: stage.initialTimeSec * m.initialTime,
    goldRankTimeSec: stage.goldRankTimeSec * m.goldRankTime,
    silverRankTimeSec: stage.silverRankTimeSec * m.silverRankTime,
  };
  assertValidStage(adjusted);
  return adjusted;
};

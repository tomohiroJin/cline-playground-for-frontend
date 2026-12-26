// CPU がカードを選ぶための評価（純粋関数・副作用なし）
//
// 値は「次の1周がどれだけ速くなるか」の目安（0.1 で約 10%）。CPU の車を1台で走らせ、
// カードごとに周回時間を測った結果に合わせてある。速さに直接効くのは速度の倍率で、
// 舵・ドリフト・壁の札は、曲がりの多いコースでだけ少し効く。

import type { Player } from '../player/types';
import type { Point } from '../shared/types';
import type { Card } from './types';
import { ALL_CARDS } from './card-catalog';
import { computeAllCardEffects } from './card-effect';
import { clamp, distance, normalizeAngle } from '../shared/math-utils';

/** カードを選ぶ時の状況 */
export interface DraftSituation {
  /** コースの曲がりの多さ（0: 丸い周回路 〜 1: 曲がりくねっている） */
  readonly cornering: number;
  /** 1周にかかる時間の見込み（秒） */
  readonly lapSec: number;
  /** 相手より後ろを走っているか */
  readonly behind: boolean;
  /** 相手との距離。相手がいなければ Infinity */
  readonly rivalDistance: number;
}

/** 1周もしていない時に使う、1周の時間の見込み（秒） */
const DEFAULT_LAP_SEC = 14;
/** 相手に近いとみなす距離 */
const CLOSE_DISTANCE = 240;
/** 後ろを走っている時に、スリップストリームが効いている時間の割合の見込み */
const SLIPSTREAM_SHARE = Object.freeze({ close: 0.6, far: 0.2 });
/** 曲がりの多いコースでの、効果の大きさ1あたりの速くなる量 */
const CORNER_WEIGHT = Object.freeze({
  accel: 0.02, turn: 0.03, driftBoost: 0.045, driftMinSpeed: 0.02, driftDecel: 0.01, wall: 0.03,
  shield: 0.01, recoveryBoost: 0.005,
});
/** 相手が近い時に足す量。衝突で押されるのを防ぐ分と、相手に近づいて HEAT がたまる分 */
const CLOSE_BONUS = Object.freeze({ shield: 0.015, heat: 0.005 });
/** ワイルドカードで発動する枚数 */
const WILDCARD_COUNT = 2;

/** 速度の倍率が効いている時間の、1周に対する割合 */
const getSpeedShare = ({ effect }: Card, { lapSec, behind, rivalDistance }: DraftSituation): number => {
  if (effect.specialType === 'slipstream') {
    if (!behind) return 0;
    return rivalDistance < CLOSE_DISTANCE ? SLIPSTREAM_SHARE.close : SLIPSTREAM_SHARE.far;
  }
  return effect.duration === undefined ? 1 : Math.min(1, effect.duration / lapSec);
};

/** カードの良さ。大きいほど、いまの状況で速くなる */
export const evaluateCard = (card: Card, situation: DraftSituation): number => {
  if (card.effect.specialType === 'wildcard') {
    const others = ALL_CARDS.filter(c => c.effect.specialType !== 'wildcard');
    const total = others.reduce((sum, c) => sum + evaluateCard(c, situation), 0);
    return WILDCARD_COUNT * total / others.length;
  }

  const shield = card.effect.shieldCount ?? 0;
  const e = computeAllCardEffects([card.effect], { elapsedSec: 0, slipstreaming: true });
  const speed = (e.speedMul - 1) * getSpeedShare(card, situation);
  const corners = situation.cornering * (
    (e.accelMul - 1) * CORNER_WEIGHT.accel
    + (e.turnMul - 1) * CORNER_WEIGHT.turn
    + (e.driftBoostMul - 1) * CORNER_WEIGHT.driftBoost
    + (1 - e.driftMinSpeedMul) * CORNER_WEIGHT.driftMinSpeed
    + (1 - e.driftDecelMul) * CORNER_WEIGHT.driftDecel
    + (1 - e.wallDamageMul) * CORNER_WEIGHT.wall
    + shield * CORNER_WEIGHT.shield
    + (e.recoveryBoost ? CORNER_WEIGHT.recoveryBoost : 0)
  );
  const close = situation.rivalDistance < CLOSE_DISTANCE
    ? shield * CLOSE_BONUS.shield + (e.heatGainMul - 1) * CLOSE_BONUS.heat
    : 0;
  return speed + corners + close;
};

/** コースの曲がりの多さ。1周で必ず曲がる 360 度を超えて、どれだけ曲がるか */
const getCornering = (points: readonly Point[]): number => {
  const n = points.length;
  const headings = points.map((p, i) => Math.atan2(points[(i + 1) % n].y - p.y, points[(i + 1) % n].x - p.x));
  const turn = headings.reduce((sum, h, i) => sum + Math.abs(normalizeAngle(headings[(i + 1) % n] - h)), 0);
  return clamp((turn - 2 * Math.PI) / (3 * Math.PI), 0, 1);
};

/** 走っている2台とコースから、カードを選ぶ時の状況を読み取る */
export const createDraftSituation = (
  self: Player, rival: Player | undefined, points: readonly Point[],
): DraftSituation => {
  const lastLap = self.lapTimes.at(-1);
  return {
    cornering: getCornering(points),
    lapSec: lastLap ? lastLap / 1000 : DEFAULT_LAP_SEC,
    behind: rival !== undefined && self.progress < rival.progress,
    rivalDistance: rival ? distance(self.x, self.y, rival.x, rival.y) : Infinity,
  };
};

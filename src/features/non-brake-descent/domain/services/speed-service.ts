import { CONFIG } from '../config';
import { SPEED_RANK } from '../constants';
import { SpeedRankValue } from '../types';
import { mathUtils } from '../math-utils';

/** 速度関連のドメインサービス */
export const speedDomain = {
  /** 速度からランクを取得する */
  getRank: (speed: number): SpeedRankValue =>
    speed < CONFIG.speed.midFrom ? SPEED_RANK.LOW : speed < CONFIG.speed.highFrom ? SPEED_RANK.MID : SPEED_RANK.HIGH,
  /** 速度に応じた色を取得する */
  getColor: (speed: number): string =>
    ['#00ff88', '#ffcc00', '#ff3344'][speedDomain.getRank(speed)],
  /** 速度に応じたスコア倍率を取得する */
  getMultiplier: (speed: number): number => [1, 2, 3][speedDomain.getRank(speed)],
  /** 加速・減速を適用する。踏ん張っている間は、加速を押していても減速する */
  accelerate: (speed: number, accel: boolean, bracing = false): number =>
    mathUtils.clamp(
      speed + (bracing ? -CONFIG.speed.braceRate : accel ? CONFIG.speed.accelRate : -CONFIG.speed.decelRate),
      CONFIG.speed.min,
      CONFIG.speed.max
    ),
  /** 速度ランクに応じたボーナスを取得する */
  getBonus: (speed: number): number => {
    const bonusByRank = [0, CONFIG.score.speedBonusMid, CONFIG.score.speedBonusHigh] as const;
    return bonusByRank[speedDomain.getRank(speed)] ?? 0;
  },
  /** 速度を 0〜1 に正規化する */
  getNormalized: (speed: number): number =>
    mathUtils.normalize(speed, CONFIG.speed.min, CONFIG.speed.max),
} as const;

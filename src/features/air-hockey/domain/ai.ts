import { CONSTANTS, GameConstants } from './constants';
import type { GameState, Puck, PuckHeading, RandomFn, Vector } from './types';
import { randomBetween } from './random';
import { clamp, distance } from '../../../shared/utils/math-utils';
import { AiBehaviorConfig, type AiPlayStyle } from './story-balance';
import { DEFAULT_PLAY_STYLE } from './character-ai-profiles';

/**
 * cpuAi.updateWithBehavior の戻り値型
 */
export type CpuUpdateResult = Pick<GameState, 'cpu' | 'cpuTarget' | 'cpuTargetTime' | 'cpuStuckTimer' | 'cpuSeenHeading'>;

/**
 * 壁バウンス予測: 予測X座標が壁を超える場合に反射をシミュレート
 */
const predictWithWallBounce = (x: number, W: number): number => {
  const margin = 20;
  let px = x;
  // 壁反射を最大3回までシミュレート
  for (let i = 0; i < 3; i++) {
    if (px < margin) {
      px = margin + (margin - px);
    } else if (px > W - margin) {
      px = (W - margin) - (px - (W - margin));
    } else {
      break;
    }
  }
  return clamp(px, margin, W - margin);
};

// ── ポジショニング定数 ──────────────────────────
/** ゴール付近の守備ポジション Y 座標 */
const DEFENSIVE_Y = 80;
/** 中央ラインからのマージン（攻撃最前線のオフセット） */
const AGGRESSIVE_MARGIN = 100;

// ── 適応度定数 ────────────────────────────────
/** 適応度が頭打ちになるスコア差 */
const ADAPTABILITY_MAX_SCORE_DIFF = 3;
/** maxSpeed への最大ブースト率 */
const ADAPTABILITY_SPEED_BOOST = 0.2;
/** predictionFactor への最大ブースト率 */
const ADAPTABILITY_PREDICTION_BOOST = 0.3;
/** wobble への最大減少率 */
const ADAPTABILITY_WOBBLE_REDUCTION = 0.5;

/**
 * スコア差に応じて AI のパラメータを強化する
 * scoreDiff: CPU が負けている点差（0 以上）
 */
export const applyAdaptability = (config: AiBehaviorConfig, scoreDiff: number): AiBehaviorConfig => {
  const playStyle = config.playStyle ?? DEFAULT_PLAY_STYLE;
  if (playStyle.adaptability <= 0 || scoreDiff <= 0) return config;

  const boost = playStyle.adaptability
    * Math.min(scoreDiff, ADAPTABILITY_MAX_SCORE_DIFF) / ADAPTABILITY_MAX_SCORE_DIFF;
  return {
    ...config,
    maxSpeed: config.maxSpeed * (1 + boost * ADAPTABILITY_SPEED_BOOST),
    predictionFactor: config.predictionFactor * (1 + boost * ADAPTABILITY_PREDICTION_BOOST),
    wobble: config.wobble * Math.max(ADAPTABILITY_WOBBLE_REDUCTION, 1 - boost * ADAPTABILITY_WOBBLE_REDUCTION),
  };
};

// ── sidePreference 定数 ────────────────────────────
/** sidePreference による最大オフセット（px） フィールド幅600の12.5% */
const SIDE_OFFSET_MAX = 75;

/**
 * sidePreference に基づくターゲット X オフセットを適用する
 * 端に寄りすぎないよう中央からの距離に応じて効果を減衰する
 */
const applySidePreference = (
  targetX: number,
  sidePreference: number,
  fieldWidth: number
): number => {
  if (sidePreference === 0) return targetX;
  const malletRadius = CONSTANTS.SIZES.MALLET;
  const offset = sidePreference * SIDE_OFFSET_MAX;
  const centerX = fieldWidth / 2;
  const maxDist = fieldWidth / 2 - malletRadius;
  const distFromCenter = Math.abs(targetX - centerX);
  const dampingFactor = 1 - (distFromCenter / maxDist) * 0.5;
  const adjustedX = targetX + offset * dampingFactor;
  return clamp(adjustedX, malletRadius, fieldWidth - malletRadius);
};

/**
 * 揺さぶりオフセットを計算する
 * lateralOscillation と lateralPeriod に基づく正弦波を返す
 */
const calculateOscillation = (playStyle: AiPlayStyle, now: number): number => {
  if (playStyle.lateralOscillation <= 0 || playStyle.lateralPeriod <= 0) return 0;
  return Math.sin(now * Math.PI * 2 / playStyle.lateralPeriod) * playStyle.lateralOscillation;
};

/**
 * aggressiveness に基づくターゲット Y 座標を計算する
 * パック位置より前には出ない制約を適用
 */
const calculateAggressiveY = (
  aggressiveness: number,
  halfH: number,
  puckY: number
): number => {
  const aggressiveY = halfH - AGGRESSIVE_MARGIN;
  const baseY = DEFENSIVE_Y + (aggressiveY - DEFENSIVE_Y) * aggressiveness;
  return Math.min(puckY + 20, baseY);
};

/**
 * パック相手陣地時の守備ポジションを defenseStyle に基づき計算する
 * #6: パック相手陣地時のみ適用。パック自陣時は aggressiveness が優先。
 */
/** 守備ポジションの自然なうろつき幅（px） */
const DEFENSE_WANDER = 20;

const applyDefenseStyle = (
  random: RandomFn,
  playStyle: AiPlayStyle,
  puck: { x: number; y: number } | undefined,
  W: number,
  H: number
): Vector => {
  const fieldCenter = W / 2;
  const goalLineY = DEFENSIVE_Y;
  const midFieldY = H / 4;
  // 自然なうろつきオフセット（機械的な固定ポジションを避ける）
  const wanderX = randomBetween(random, -DEFENSE_WANDER, DEFENSE_WANDER);
  const wanderY = randomBetween(random, -DEFENSE_WANDER / 2, DEFENSE_WANDER / 2);

  switch (playStyle.defenseStyle) {
    case 'wide': {
      const trackX = puck ? puck.x * 0.6 + fieldCenter * 0.4 : fieldCenter;
      return { x: trackX + wanderX, y: goalLineY + CONSTANTS.SIZES.MALLET * 2 + wanderY };
    }
    case 'aggressive':
      return {
        x: (puck ? puck.x * 0.3 + fieldCenter * 0.7 : fieldCenter) + wanderX,
        y: midFieldY + wanderY,
      };
    case 'center':
    default:
      return { x: fieldCenter + wanderX, y: goalLineY + CONSTANTS.SIZES.MALLET * 2 + wanderY };
  }
};

/** 自陣から中央を越えて、この距離まで来たパックを迎え撃つ（px） */
const INTERCEPT_MARGIN = 50;

/** パックが迎え撃つ範囲にいて、自分のゴールへ向かっているか */
const isIncoming = (puck: Puck, fieldHeight: number): boolean =>
  puck.vy < 0 && puck.y < fieldHeight / 2 + INTERCEPT_MARGIN;

const minBy = (pucks: readonly Puck[], cost: (puck: Puck) => number): Puck =>
  pucks.reduce((best, puck) => (cost(puck) < cost(best) ? puck : best));

/**
 * 自分のゴール（上）にとって最も危険なパックを選ぶ
 * 迎え撃つ範囲で向かって来るもの、遠くから向かって来るもの、それ以外の順に見て、
 * 向かって来るものは早く着く方、それ以外はゴールに近い方を選ぶ
 */
export const findMostDangerousPuck = (pucks: readonly Puck[], fieldHeight: number): Puck | undefined => {
  if (pucks.length <= 1) return pucks[0];
  const incoming = pucks.filter(p => isIncoming(p, fieldHeight));
  const approaching = incoming.length > 0 ? incoming : pucks.filter(p => p.vy < 0);
  return approaching.length > 0 ? minBy(approaching, p => p.y / -p.vy) : minBy(pucks, p => p.y);
};

/** マレットが目標にできる、いちばん奥の位置（px） */
const MIN_TARGET_Y = 50;
/** パックに触れずに回り込むときの、マレットとの間隔（px） */
const DETOUR_MARGIN = 12;
/** 奥の壁ぎわのパックを待つときに、さらに空ける間隔（px） */
const WAIT_DISTANCE = 50;

/** 自分のゴールとマレットの間に入り込んだパックのうち、いちばん近いもの */
const findPuckBehind = ({ cpu, pucks }: GameState, reach: number): Puck | undefined => {
  const behind = pucks.filter(p => p.y < cpu.y && cpu.y - p.y < reach * 3);
  return behind.length > 0 ? minBy(behind, p => distance(p.x, p.y, cpu.x, cpu.y)) : undefined;
};

/** 背後のパックを自分のゴールへ押し込まないよう、横へよけながらゴール側へ戻る位置 */
const getDetourTarget = (cpu: Vector, puck: Puck, reach: number, W: number): Vector => {
  const gap = reach + DETOUR_MARGIN;
  // パックが奥の壁ぎわにあると後ろへ回れない。隅へ追い詰めて止めてしまわないよう、間を空けて出て来るのを待つ
  const side = cpu.x >= puck.x ? 1 : -1;
  if (puck.y - gap < MIN_TARGET_Y) return { x: puck.x + side * (gap + WAIT_DISTANCE), y: DEFENSIVE_Y };
  const x = puck.x + side * gap;
  // 壁との間が足りなければ、反対側から回り込む
  const hasRoom = x >= 60 && x <= W - 60;
  return { x: hasRoom ? x : puck.x - side * gap, y: puck.y - gap };
};

/** 次の一歩で、背後のパックを自分のゴールの方へ押してしまうか（パックが今の位置でも、1フレーム後でも） */
const isPushingBack = (next: Vector, puck: Puck, reach: number): boolean => {
  const limit = reach + DETOUR_MARGIN / 2;
  return distance(next.x, next.y, puck.x, puck.y) < limit
    || distance(next.x, next.y, puck.x + puck.vx, puck.y + puck.vy) < limit;
};

const headingOf = (puck: Puck | undefined): PuckHeading => ({
  x: Math.sign(puck?.vx ?? 0),
  y: Math.sign(puck?.vy ?? 0),
});

const isSameHeading = (a: PuckHeading | undefined, b: PuckHeading): boolean => a?.x === b.x && a.y === b.y;

export const cpuAi = {
  /**
   * AiBehaviorConfig ベースのターゲット計算
   */
  calculateTargetWithBehavior(
    random: RandomFn,
    game: GameState,
    config: AiBehaviorConfig,
    now: number,
    consts: GameConstants = CONSTANTS
  ): Vector {
    const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
    const { cpu, pucks } = game;
    const puck = findMostDangerousPuck(pucks, H);
    const playStyle = config.playStyle ?? DEFAULT_PLAY_STYLE;

    // 範囲外ならホームポジションに戻る
    if (cpu.x < 50 || cpu.x > W - 50) return { x: W / 2, y: 80 };

    // パックがマレットよりゴール側にあるときは、前へ押さずに先にゴール側へ戻る
    const reach = consts.SIZES.MALLET + consts.SIZES.PUCK;
    const behind = findPuckBehind(game, reach);
    if (behind) return getDetourTarget(cpu, behind, reach, W);

    // パックが CPU 側に向かっている場合
    if (puck && isIncoming(puck, H)) {
      let predictedX = puck.x + puck.vx * config.predictionFactor;

      // 壁バウンス予測
      if (config.wallBounce) {
        predictedX = predictWithWallBounce(predictedX, W);
      }

      // ウォブル（ブレ）
      if (config.wobble > 0) {
        predictedX += randomBetween(random, -config.wobble, config.wobble);
      }

      // centerWeight: ターゲットを中央に寄せる
      if (config.centerWeight > 0) {
        predictedX = predictedX * (1 - config.centerWeight) + (W / 2) * config.centerWeight;
      }

      // sidePreference: ホームポジションのオフセット（適用順: side → oscillation → clamp）
      predictedX = applySidePreference(predictedX, playStyle.sidePreference, W);

      // 揺さぶり: 正弦波によるX方向オフセット（sidePreference 適用後に加算）
      predictedX += calculateOscillation(playStyle, now);

      // aggressiveness によるY座標制御（守備的〜攻撃的ポジション）
      const targetY = calculateAggressiveY(playStyle.aggressiveness, H / 2, puck.y);

      return { x: predictedX, y: targetY };
    }

    // パックが相手陣地 or 遠い時: defenseStyle に基づく守備ポジション（#6: この場合のみ適用）
    return applyDefenseStyle(random, playStyle, puck, W, H);
  },

  /**
   * AiBehaviorConfig ベースの CPU 更新
   * scoreDiff: CPU が負けている点差（オプショナル・後方互換）
   */
  updateWithBehavior(
    random: RandomFn,
    game: GameState,
    config: AiBehaviorConfig,
    now: number,
    consts: GameConstants = CONSTANTS,
    scoreDiff?: number
  ): CpuUpdateResult | null {
    const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
    // 適応度に基づいてパラメータを動的に調整
    const effectiveConfig = applyAdaptability(config, scoreDiff ?? 0);
    const { reactionDelay } = effectiveConfig.playStyle ?? DEFAULT_PLAY_STYLE;
    let { cpuTarget, cpuTargetTime, cpuSeenHeading } = game;

    // パックの向きが変わったら、反応するまでの間は前の目標へ動き続ける
    const heading = headingOf(findMostDangerousPuck(game.pucks, H));
    const isReacting = !isSameHeading(cpuSeenHeading, heading) && now - cpuTargetTime < reactionDelay;
    if (!cpuTarget || !isReacting) {
      cpuTarget = this.calculateTargetWithBehavior(random, game, effectiveConfig, now, consts);
      cpuTargetTime = now;
      cpuSeenHeading = heading;
    }
    const target = cpuTarget;

    // スキップ率
    if (effectiveConfig.skipRate > 0 && random() < effectiveConfig.skipRate) {
      return null;
    }

    const clampedTargetX = clamp(target.x, 60, W - 60);
    const clampedTargetY = clamp(target.y, MIN_TARGET_Y, H / 2 - 50);
    const dx = clampedTargetX - game.cpu.x;
    const dy = clampedTargetY - game.cpu.y;
    const dist = distance(0, 0, dx, dy);

    let newVx: number;
    let newVy: number;
    if (dist > 3) {
      const speed = Math.min(dist * 0.08, effectiveConfig.maxSpeed);
      newVx = (dx / dist) * speed;
      newVy = (dy / dist) * speed;
    } else {
      newVx = 0;
      newVy = 0;
    }

    const reach = consts.SIZES.MALLET + consts.SIZES.PUCK;
    const behind = findPuckBehind(game, reach);
    if (behind && newVy < 0 && isPushingBack({ x: game.cpu.x + newVx, y: game.cpu.y + newVy }, behind, reach)) {
      newVy = 0;
    }

    let newX = clamp(game.cpu.x + newVx, 50, W - 50);
    let newY = clamp(game.cpu.y + newVy, 40, H / 2 - 40);

    // スタック検出
    const actualDx = newX - game.cpu.x;
    const actualDy = newY - game.cpu.y;
    const barelyMoved = Math.abs(actualDx) < 0.5 && Math.abs(actualDy) < 0.5;

    let cpuStuckTimer = game.cpuStuckTimer;
    if (barelyMoved) {
      if (cpuStuckTimer === 0) {
        cpuStuckTimer = now;
      } else if (now - cpuStuckTimer > 2000) {
        newX = W / 2;
        newY = 80;
        cpuTarget = { x: W / 2, y: 80 };
        cpuTargetTime = now;
        cpuStuckTimer = 0;
      }
    } else {
      cpuStuckTimer = 0;
    }

    return {
      cpu: { ...game.cpu, x: newX, y: newY, vx: newVx, vy: newVy },
      cpuTarget,
      cpuTargetTime,
      cpuStuckTimer,
      cpuSeenHeading,
    };
  },
};

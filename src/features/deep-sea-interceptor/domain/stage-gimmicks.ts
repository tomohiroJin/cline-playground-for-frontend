// ============================================================================
// Deep Sea Interceptor - ステージごとの環境ギミック
// ============================================================================

import { clamp } from '../../../shared/utils/math-utils';
import {
  CONFIG, STAGE_CONFIG, CURRENT_CHANGE_INTERVAL_MS, CURRENT_FORCE, CURRENT_BULLET_FACTOR,
  MINE_SPAWN_INTERVAL_MS, MINE_MAX_COUNT, THERMAL_VENT_INTERVAL_MS, THERMAL_VENT_WIDTH,
  THERMAL_VENT_WARNING_MS, THERMAL_VENT_ACTIVE_MS, THERMAL_VENT_MAX_LIFE_MS,
  BIOLUMINESCENCE_SPAWN_CHANCE, BIOLUMINESCENCE_DURATION_MS,
  BIOLUMINESCENCE_DETECT_RANGE, PRESSURE_START_MS, PRESSURE_SHRINK_RATE,
  PRESSURE_MIN_WIDTH_RATIO, FRAME_MS,
} from './constants';
import { entityFactory } from './entity-factory';
import { randomRange } from './random';
import type { RandomFn } from './random';
import type { GameState, EnemyType } from './types';

/** Stage 1: 海流 — プレイヤーと弾に横方向の力を適用 */
function applyCurrentGimmick(gd: GameState, now: number): void {
  if (now - gd.currentChangeTime > CURRENT_CHANGE_INTERVAL_MS) {
    gd.currentDirection *= -1;
    gd.currentChangeTime = now;
  }
  const force = gd.currentDirection * CURRENT_FORCE;
  gd.player.x += force;
  gd.enemyBullets.forEach(b => { b.vx += force * CURRENT_BULLET_FACTOR; });
}

/** Stage 2: 機雷原 — 機雷スポーン */
function applyMinefieldGimmick(random: RandomFn, gd: GameState, now: number, stage: number): void {
  if (now % MINE_SPAWN_INTERVAL_MS < FRAME_MS && gd.enemies.filter(e => e.enemyType === 'mine').length < MINE_MAX_COUNT) {
    gd.enemies.push(
      entityFactory.enemy(random, 'mine' as EnemyType, randomRange(random, 80, 720), randomRange(random, 100, 600), stage)
    );
  }
}

/** Stage 3: 熱水柱 — 定期的に噴出（ダメージは processPlayerDamage で判定する） */
function applyThermalVentGimmick(random: RandomFn, gd: GameState, now: number): void {
  gd.thermalVentTimer += FRAME_MS;
  if (gd.thermalVentTimer > THERMAL_VENT_INTERVAL_MS) {
    gd.thermalVentTimer = 0;
    const x = randomRange(random, 80, 720);
    gd.thermalVents.push({
      x,
      width: THERMAL_VENT_WIDTH,
      active: false,
      startTime: now + THERMAL_VENT_WARNING_MS,
      warningTime: now,
    });
  }
  // 熱水柱の更新
  gd.thermalVents = gd.thermalVents.filter(v => {
    if (!v.active && now >= v.startTime) {
      v.active = true;
    }
    if (v.active && now - v.startTime > THERMAL_VENT_ACTIVE_MS) return false;
    if (now - v.warningTime > THERMAL_VENT_MAX_LIFE_MS) return false;
    return true;
  });
}

/** Stage 4: 発光プランクトン — 光る粒子を生成 */
function applyBioluminescenceGimmick(random: RandomFn, gd: GameState, now: number): void {
  if (random() < BIOLUMINESCENCE_SPAWN_CHANCE && gd.particles.length < 60) {
    gd.particles.push(entityFactory.particle(
      random,
      randomRange(random, 20, 780),
      randomRange(random, 20, 980),
      { color: '#44ffaa', velocity: { x: (random() - 0.5) * 0.5, y: -0.3 }, life: 120 }
    ));
  }
  // プレイヤーが発光粒子に近づくと明るくなる
  if (!gd.luminescence) {
    const nearParticle = gd.particles.some(p =>
      p.color === '#44ffaa' &&
      Math.abs(p.x - gd.player.x) < BIOLUMINESCENCE_DETECT_RANGE &&
      Math.abs(p.y - gd.player.y) < BIOLUMINESCENCE_DETECT_RANGE
    );
    if (nearParticle) {
      gd.luminescence = true;
      gd.luminescenceEndTime = now + BIOLUMINESCENCE_DURATION_MS;
    }
  }
  if (gd.luminescence && now > gd.luminescenceEndTime) {
    gd.luminescence = false;
  }
}

/** Stage 5: 水圧 — ステージに入って一定時間後から壁が収縮 */
function applyPressureGimmick(gd: GameState, now: number): void {
  // ステージ5から直接始めたとき（stageClearTime が 0）はゲーム開始から数える
  const elapsed = now - Math.max(gd.gameStartTime, gd.stageClearTime);
  if (elapsed > PRESSURE_START_MS && !gd.bossDefeated) {
    const minWidth = CONFIG.canvas.width * PRESSURE_MIN_WIDTH_RATIO;
    const targetHalfWidth = Math.max(minWidth / 2, CONFIG.canvas.width / 2 - (elapsed - PRESSURE_START_MS) * PRESSURE_SHRINK_RATE / FRAME_MS);
    const cx = CONFIG.canvas.width / 2;
    gd.pressureBounds.left = cx - targetHalfWidth;
    gd.pressureBounds.right = cx + targetHalfWidth;
    // プレイヤーを壁内に制限
    gd.player.x = clamp(gd.player.x, gd.pressureBounds.left + 30, gd.pressureBounds.right - 30);
  }
  // ボス撃破で解除
  if (gd.bossDefeated) {
    gd.pressureBounds.left = 0;
    gd.pressureBounds.right = CONFIG.canvas.width;
  }
}

/** ステージごとの環境ギミックを1フレーム分適用する */
export function applyStageGimmick(
  random: RandomFn,
  gd: GameState,
  now: number,
  stage: number,
  gimmick: typeof STAGE_CONFIG[number]['gimmick']
): void {
  switch (gimmick) {
    case 'current': applyCurrentGimmick(gd, now); break;
    case 'minefield': applyMinefieldGimmick(random, gd, now, stage); break;
    case 'thermalVent': applyThermalVentGimmick(random, gd, now); break;
    case 'bioluminescence': applyBioluminescenceGimmick(random, gd, now); break;
    case 'pressure': applyPressureGimmick(gd, now); break;
  }
}

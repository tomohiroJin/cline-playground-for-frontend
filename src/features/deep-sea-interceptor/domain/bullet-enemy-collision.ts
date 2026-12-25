// ============================================================================
// Deep Sea Interceptor - 自機の弾と敵の当たり
// ============================================================================

import { collision } from './collision';
import {
  CONFIG, ITEM_CONFIG, COLOR_PALETTE, MAX_COMBO_MULTIPLIER, COMBO_MULTIPLIER_INCREMENT,
  BOSS_DEFEAT_SCREEN_SHAKE, BOSS_DEFEAT_SCREEN_FLASH, MIDBOSS_DEFEAT_SCREEN_SHAKE,
} from './constants';
import { isBoss, isMidboss } from './enemy';
import { getEnemyVisual } from './enemy-visual';
import { entityFactory } from './entity-factory';
import { randomRange, randomChoice } from './random';
import type { RandomFn } from './random';
import type { Enemy, Bullet, Item, Particle, AudioEvent } from './types';

/** 通常敵撃破時のパーティクル数 */
const REGULAR_DEFEAT_PARTICLE_COUNT = 6;

/** 通常敵撃破パーティクルの散布半径 */
const REGULAR_DEFEAT_PARTICLE_SPREAD = 20;

/** 弾-敵衝突結果 */
export interface CollisionResult {
  bullets: Bullet[];
  enemies: Enemy[];
  scoreDelta: number;
  comboState: { combo: number; maxCombo: number; comboTimer: number };
  items: Item[];
  particles: Particle[];
  audioEvents: AudioEvent[];
  bossDefeated: boolean;
  screenShake: number;
  screenFlash: number;
}

/** 撃破時のパーティクルを生成する */
function createDefeatParticles(
  random: RandomFn,
  x: number,
  y: number,
  count: number,
  spread: number,
  colors: string[]
): Particle[] {
  return Array.from({ length: count }, () =>
    entityFactory.particle(
      random,
      x + randomRange(random, -spread, spread),
      y + randomRange(random, -spread, spread),
      { color: randomChoice(random, colors) },
    )
  );
}

/** 弾-敵衝突処理（純粋関数） */
export function processBulletEnemyCollisions(
  random: RandomFn,
  bullets: Bullet[],
  enemies: Enemy[],
  currentCombo: number,
  diffConfig: { scoreMultiplier: number },
  now: number,
): CollisionResult {
  const audioEvents: AudioEvent[] = [];
  const newItems: Item[] = [];
  const newParticles: Particle[] = [];
  let combo = currentCombo;
  let maxCombo = currentCombo;
  let comboTimer = 0;
  let scoreDelta = 0;
  let bossDefeated = false;
  let screenShake = 0;
  let screenFlash = 0;

  // 敵の HP を一時コピー（ミューテーション回避）
  const enemyHps = enemies.map(e => e.hp);
  // 非致死ヒットで被弾した敵の時刻を記録（被弾フラッシュ用）
  const hitTimes: (number | undefined)[] = enemies.map(() => undefined);

  const survivingBullets = bullets.filter(b => {
    let hit = false;
    enemies.forEach((e, idx) => {
      if (enemyHps[idx] > 0 && collision.bulletEnemy(b, e)) {
        // Boss5 第1形態: 外殻が閉じている間はダメージ無効（貫通弾は貫通する）
        if (e.enemyType === 'boss5' && e.bossPhase === 1 && !e.shellOpen) {
          if (!b.piercing) hit = true;
          audioEvents.push({ name: 'hit' });
          return;
        }
        hit = true;
        enemyHps[idx] -= b.damage;
        if (enemyHps[idx] <= 0) {
          audioEvents.push({ name: 'destroy' });
          combo++;
          comboTimer = now;
          maxCombo = Math.max(maxCombo, combo);
          const multiplier = Math.min(MAX_COMBO_MULTIPLIER, 1.0 + combo * COMBO_MULTIPLIER_INCREMENT);
          scoreDelta += Math.floor(e.points * multiplier * diffConfig.scoreMultiplier);
          if (isBoss(e)) {
            bossDefeated = true;
            screenShake = BOSS_DEFEAT_SCREEN_SHAKE;
            screenFlash = BOSS_DEFEAT_SCREEN_FLASH;
            newItems.push(entityFactory.item(random, e.x, e.y, 'bomb'));
            newParticles.push(...createDefeatParticles(random, e.x, e.y, 20, 60, ['#ff6', '#f80', '#fa0', '#ff4']));
          } else if (isMidboss(e)) {
            screenShake = MIDBOSS_DEFEAT_SCREEN_SHAKE;
            const dropItem = random() < 0.5 ? 'life' : 'power';
            newItems.push(entityFactory.item(random, e.x, e.y, dropItem as 'life' | 'power'));
            newParticles.push(...createDefeatParticles(random, e.x, e.y, 10, 40, ['#88f', '#aaf', '#66f']));
          } else {
            // 通常敵: 型別カラーの撃破バースト（爽快感）＋従来のアイテムドロップ判定
            const burstColor = getEnemyVisual(e.enemyType)?.glowColor ?? COLOR_PALETTE.particle.death;
            // 注意: createDefeatParticles は乱数を消費する。後段のドロップ抽選より前に
            // 呼ぶが、乱数は独立試行のためドロップ確率は不変（分布中立）。
            // この順序を「最適化」目的で入れ替えても確率は変わらないが、将来シード付き
            // リプレイを導入する場合は消費順が再現性に影響する点に注意。
            newParticles.push(
              ...createDefeatParticles(random, e.x, e.y, REGULAR_DEFEAT_PARTICLE_COUNT, REGULAR_DEFEAT_PARTICLE_SPREAD, [burstColor, '#ffffff', COLOR_PALETTE.particle.hit])
            );
            if (random() < CONFIG.spawn.itemChance) {
              newItems.push(entityFactory.item(random, e.x, e.y, randomChoice(random, Object.keys(ITEM_CONFIG) as Array<keyof typeof ITEM_CONFIG>)));
            }
          }
        } else {
          audioEvents.push({ name: 'hit' });
          hitTimes[idx] = now;
        }
      }
    });
    return !hit || b.piercing;
  });

  // HP を反映した敵リスト
  const survivingEnemies = enemies
    .map((e, idx) => ({ ...e, hp: enemyHps[idx], lastHitAt: hitTimes[idx] ?? e.lastHitAt }))
    .filter(e => e.hp > 0);

  return {
    bullets: survivingBullets,
    enemies: survivingEnemies,
    scoreDelta,
    comboState: { combo, maxCombo, comboTimer },
    items: newItems,
    particles: newParticles,
    audioEvents,
    bossDefeated,
    screenShake,
    screenFlash,
  };
}

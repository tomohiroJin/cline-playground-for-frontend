// ============================================================================
// Deep Sea Interceptor - エンティティ生成
// ============================================================================

import { CONFIG, ENEMY_CONFIG } from './constants';
import { isBossType } from './enemy';
import { randomInt, randomRange } from './random';
import type { RandomFn } from './random';
import type { Bullet, Enemy, EnemyBullet, Item, Particle, Bubble, Position, ItemType, WeaponType, EnemyType } from './types';

// ユニークID生成
const uniqueId = (() => {
  let id = 0;
  return (random: RandomFn) => ++id + random();
})();

/** エンティティファクトリ */
export const entityFactory = {
  /** プレイヤー弾の生成 */
  bullet: (
    random: RandomFn,
    x: number,
    y: number,
    {
      charged = false,
      angle = -Math.PI / 2,
      weaponType = 'torpedo' as WeaponType,
      damage: dmgOverride,
      speed: spdOverride,
      size: sizeOverride,
      piercing = false,
      homing = false,
      lifespan,
    }: {
      charged?: boolean;
      angle?: number;
      weaponType?: WeaponType;
      damage?: number;
      speed?: number;
      size?: number;
      piercing?: boolean;
      homing?: boolean;
      lifespan?: number;
    } = {}
  ): Bullet => {
    const cfg = CONFIG.bullet;
    return {
      id: uniqueId(random),
      x,
      y,
      type: 'bullet',
      weaponType,
      charged,
      angle,
      speed: spdOverride ?? (charged ? cfg.chargedSpeed : cfg.speed),
      damage: dmgOverride ?? (charged ? cfg.chargedDamage : 1),
      size: sizeOverride ?? (charged ? cfg.chargedSize : cfg.size),
      piercing: piercing || (charged && weaponType === 'torpedo'),
      homing,
      lifespan,
    };
  },

  /** 敵キャラクターの生成 */
  enemy: (random: RandomFn, type: EnemyType, x: number, y: number, stage = 1): Enemy => {
    const cfg = ENEMY_CONFIG[type];
    if (!cfg) throw new Error(`Invalid enemy type: ${type}`);
    const boss = isBossType(type);
    const hp = boss ? cfg.hp + stage * 15 : cfg.hp;
    return {
      id: uniqueId(random),
      x,
      y,
      type: 'enemy',
      enemyType: type,
      hp,
      maxHp: hp,
      speed: cfg.speed,
      points: cfg.points,
      size: CONFIG.enemy.baseSize * cfg.sizeRatio,
      canShoot: cfg.canShoot,
      fireRate: cfg.fireRate,
      lastShotAt: 0,
      lastHitAt: 0,
      movementPattern: randomInt(random, 0, 2),
      angle: 0,
      bossPhase: boss ? 1 : 0,
      // Boss5 用: 外殻は閉じた状態から開始、タイマーを 0 にして即座にカウント開始
      shellOpen: false,
      shellToggleTime: 0,
      lastSummonTime: 0,
    };
  },

  /** 敵弾の生成 */
  enemyBullet: (random: RandomFn, x: number, y: number, velocity: Position): EnemyBullet => ({
    id: uniqueId(random),
    x,
    y,
    type: 'enemyBullet',
    vx: velocity.x,
    vy: velocity.y,
    size: 16,
  }),

  /** アイテムの生成 */
  item: (random: RandomFn, x: number, y: number, itemType: ItemType): Item => ({
    id: uniqueId(random),
    x,
    y,
    type: 'item',
    itemType,
    size: 48,
    speed: 2.0,
  }),

  /** パーティクルの生成 */
  particle: (
    random: RandomFn,
    x: number,
    y: number,
    {
      color,
      life = 15,
      velocity,
    }: { color: string; life?: number; velocity?: Position } = { color: '#fff' }
  ): Particle => ({
    id: uniqueId(random),
    x,
    y,
    type: 'particle',
    color,
    vx: velocity?.x ?? randomRange(random, -3, 3),
    vy: velocity?.y ?? randomRange(random, -3, 3),
    life,
    maxLife: life,
    size: randomRange(random, 4, 10),
  }),

  /** 泡の生成 */
  bubble: (random: RandomFn): Bubble => ({
    id: uniqueId(random),
    x: randomRange(random, 0, CONFIG.canvas.width),
    y: CONFIG.canvas.height + 10,
    size: randomRange(random, 4, 14),
    speed: randomRange(random, 0.5, 1.5),
    opacity: randomRange(random, 0.1, 0.3),
  }),
};

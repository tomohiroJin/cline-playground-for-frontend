// ============================================================================
// Deep Sea Interceptor - 敵AI
// ============================================================================

import { entityFactory } from './entity-factory';
import type { RandomFn } from './random';
import type { Enemy, EnemyBullet, EnemyType, Position, ShotPattern } from './types';

/** ボスタイプのサブセット */
type BossType = Extract<EnemyType, 'boss1' | 'boss2' | 'boss3' | 'boss4' | 'boss5'>;

/** ミッドボスタイプのサブセット */
type MidbossType = Extract<EnemyType, 'midboss1' | 'midboss2' | 'midboss3' | 'midboss4' | 'midboss5'>;

/** Position ベクトルを正規化 */
const normalize = ({ x, y }: Position): Position => {
  const m = Math.hypot(x, y);
  return m === 0 ? { x: 0, y: 0 } : { x: x / m, y: y / m };
};

/** ベクトルを回転 */
const rotateVector = (v: Position, angle: number): Position => ({
  x: v.x * Math.cos(angle) - v.y * Math.sin(angle),
  y: v.x * Math.sin(angle) + v.y * Math.cos(angle),
});

// ============================================================================
// 弾幕生成ヘルパー関数
// ============================================================================

/** 自機狙い弾の設定 */
interface AimedBulletConfig {
  readonly offsetX: number;
  readonly speed: number;
}

/**
 * 扇状弾を生成する
 * 指定した角度配列に沿って、ターゲット方向を基準に弾を扇状に展開する
 */
const createFanBullets = (
  random: RandomFn,
  boss: Enemy,
  dir: Position,
  angles: readonly number[],
  speed: number
): EnemyBullet[] =>
  angles.map(a => {
    const rotated = rotateVector(dir, a);
    return entityFactory.enemyBullet(random, boss.x, boss.y, {
      x: rotated.x * speed,
      y: rotated.y * speed,
    });
  });

/**
 * N方向回転弾を生成する
 * 等間隔にN方向へ弾を放射状に発射する
 */
const createRadialBullets = (
  random: RandomFn,
  boss: Enemy,
  count: number,
  speed: number,
  offsetAngle = 0
): EnemyBullet[] => {
  const bullets: EnemyBullet[] = [];
  for (let i = 0; i < count; i++) {
    const angle = offsetAngle + (Math.PI * 2 * i) / count;
    bullets.push(
      entityFactory.enemyBullet(random, boss.x, boss.y, {
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed,
      })
    );
  }
  return bullets;
};

/**
 * 自機狙い弾を生成する
 * 設定配列に基づいて、ターゲット方向への弾を複数生成する
 */
const createAimedBullets = (
  random: RandomFn,
  boss: Enemy,
  target: Position,
  configs: readonly AimedBulletConfig[]
): EnemyBullet[] => {
  const dir = normalize({ x: target.x - boss.x, y: target.y - boss.y });
  return configs.map(({ offsetX, speed }) =>
    entityFactory.enemyBullet(random, boss.x + offsetX, boss.y, {
      x: dir.x * speed,
      y: dir.y * speed,
    })
  );
};

/** 弾のパターン（now は弾の向きや種類の切り替えに使う時刻） */
type BulletPattern = (random: RandomFn, boss: Enemy, target: Position, now: number) => EnemyBullet[];

/** ボス別攻撃パターン */
export const BOSS_PATTERNS: Record<BossType, Record<number, BulletPattern>> = {
  // boss1: アンコウ・ガーディアン
  boss1: {
    // Phase 1: 5発の扇状弾
    1: (random, boss, target) => {
      const dir = normalize({ x: target.x - boss.x, y: target.y - boss.y });
      return createFanBullets(random, boss, dir, [-0.52, -0.26, 0, 0.26, 0.52], 4);
    },
    // Phase 2: 引き寄せ + 自機狙い弾
    2: (random, boss, target) =>
      createAimedBullets(random, boss, target, [
        { offsetX: 0, speed: 5 },
        { offsetX: -30, speed: 4.5 },
        { offsetX: 30, speed: 4.5 },
      ]),
    // Phase 3: 扇状弾 + 自機狙い弾を交互
    3: (random, boss, target) => {
      const dir = normalize({ x: target.x - boss.x, y: target.y - boss.y });
      const fanBullets = createFanBullets(random, boss, dir, [-0.52, -0.26, 0, 0.26, 0.52], 4.5);
      const aimedBullets = createAimedBullets(random, boss, target, [
        { offsetX: 0, speed: 5.5 },
        { offsetX: -30, speed: 5 },
        { offsetX: 30, speed: 5 },
      ]);
      return [...fanBullets, ...aimedBullets];
    },
  },

  // boss2: マインレイヤー
  boss2: {
    // Phase 1: 機雷設置風（静止弾）+ 直線弾
    1: (random, boss, _target) => [
      entityFactory.enemyBullet(random, boss.x, boss.y + 40, { x: 0, y: 0.7 }),
      entityFactory.enemyBullet(random, boss.x - 60, boss.y, { x: -2, y: 4 }),
      entityFactory.enemyBullet(random, boss.x + 60, boss.y, { x: 2, y: 4 }),
    ],
    // Phase 2: 高速機雷 + 自機狙い弾
    2: (random, boss, target) => [
      entityFactory.enemyBullet(random, boss.x - 40, boss.y + 20, { x: 0, y: 1.0 }),
      entityFactory.enemyBullet(random, boss.x + 40, boss.y + 20, { x: 0, y: 1.0 }),
      ...createAimedBullets(random, boss, target, [
        { offsetX: 0, speed: 5 },
        { offsetX: 0, speed: 4 },
      ]),
    ],
    // Phase 3: 機雷設置 + 高速自機狙いを同時
    3: (random, boss, target) => [
      entityFactory.enemyBullet(random, boss.x, boss.y + 40, { x: 0, y: 0.7 }),
      entityFactory.enemyBullet(random, boss.x - 60, boss.y, { x: -2, y: 4 }),
      entityFactory.enemyBullet(random, boss.x + 60, boss.y, { x: 2, y: 4 }),
      ...createAimedBullets(random, boss, target, [
        { offsetX: 0, speed: 5.5 },
        { offsetX: -40, speed: 5 },
        { offsetX: 40, speed: 5 },
      ]),
    ],
  },

  // boss3: サーマルドラゴン
  boss3: {
    // Phase 1: 回転弾（12方向）
    1: (random, boss, _target, now) => {
      const offset = (now / 500) % (Math.PI * 2);
      return createRadialBullets(random, boss, 12, 3.5, offset);
    },
    // Phase 2: 高密度回転弾
    2: (random, boss, target, now) => {
      const offset = (now / 400) % (Math.PI * 2);
      return [
        ...createRadialBullets(random, boss, 16, 4, offset),
        ...createAimedBullets(random, boss, target, [{ offsetX: 0, speed: 5.5 }]),
      ];
    },
    // Phase 3: 16方向弾幕 + 自機狙いを同時
    3: (random, boss, target, now) => {
      const offset = (now / 350) % (Math.PI * 2);
      return [
        ...createRadialBullets(random, boss, 16, 4.5, offset),
        ...createAimedBullets(random, boss, target, [
          { offsetX: 0, speed: 6 },
          { offsetX: 0, speed: 5 },
        ]),
      ];
    },
  },

  // boss4: ルミナス・リヴァイアサン
  boss4: {
    // Phase 1: 波状弾幕（sin波弾道）
    1: (random, boss, _target, now) => {
      const bullets: EnemyBullet[] = [];
      for (let i = -2; i <= 2; i++) {
        bullets.push(
          entityFactory.enemyBullet(random, boss.x + i * 50, boss.y, {
            x: Math.sin(now / 300 + i) * 2,
            y: 4,
          })
        );
      }
      return bullets;
    },
    // Phase 2: 稲妻パターン（縦線弾幕）
    2: (random, boss, _target) => {
      const bullets: EnemyBullet[] = [];
      for (let i = 0; i < 8; i++) {
        const xOffset = (i - 3.5) * 80;
        bullets.push(
          entityFactory.enemyBullet(random, boss.x + xOffset, boss.y, { x: 0, y: 4.5 + random() })
        );
      }
      return bullets;
    },
    // Phase 3: 波状弾幕 + 稲妻パターンを同時
    3: (random, boss, _target, now) => {
      const bullets: EnemyBullet[] = [];
      for (let i = -2; i <= 2; i++) {
        bullets.push(
          entityFactory.enemyBullet(random, boss.x + i * 50, boss.y, {
            x: Math.sin(now / 300 + i) * 2.5,
            y: 4.5,
          })
        );
      }
      for (let i = 0; i < 6; i++) {
        const xOffset = (i - 2.5) * 80;
        bullets.push(
          entityFactory.enemyBullet(random, boss.x + xOffset, boss.y, { x: 0, y: 5 + random() })
        );
      }
      return bullets;
    },
  },

  // boss5: アビサル・コア
  boss5: {
    // Phase 1（外殻）: 他ボスのパターンをランダム選択
    1: (random, boss, target, now) => {
      const patterns = [
        BOSS_PATTERNS.boss1[1],
        BOSS_PATTERNS.boss2[1],
        BOSS_PATTERNS.boss3[1],
        BOSS_PATTERNS.boss4[1],
      ];
      const idx = Math.floor(now / 3000) % patterns.length;
      return patterns[idx](random, boss, target, now);
    },
    // Phase 2（内核露出）: 16方向回転弾幕
    2: (random, boss, target, now) => {
      const offset = (now / 300) % (Math.PI * 2);
      return [
        ...createRadialBullets(random, boss, 16, 4.5, offset),
        ...createAimedBullets(random, boss, target, [{ offsetX: 0, speed: 5 }]),
      ];
    },
    // Phase 3（暴走コア）: 24方向全方位弾幕 + ホーミング弾
    3: (random, boss, target, now) => {
      const offset = (now / 250) % (Math.PI * 2);
      return [
        ...createRadialBullets(random, boss, 24, 5, offset),
        ...createAimedBullets(random, boss, target, [
          { offsetX: -40, speed: 6 },
          { offsetX: 40, speed: 6 },
        ]),
      ];
    },
  },
};

/** ミッドボス別攻撃パターン */
export const MIDBOSS_PATTERNS: Record<MidbossType, BulletPattern> = {
  // midboss1: ヤドカリ — 3WAY弾
  midboss1: (random, boss, target) => {
    const dir = normalize({ x: target.x - boss.x, y: target.y - boss.y });
    return createFanBullets(random, boss, dir, [-0.3, 0, 0.3], 4);
  },
  // midboss2: 双子エイ — 左右交互弾
  midboss2: (random, boss, _target) => [
    entityFactory.enemyBullet(random, boss.x - 40, boss.y, { x: -2, y: 4 }),
    entityFactory.enemyBullet(random, boss.x + 40, boss.y, { x: 2, y: 4 }),
  ],
  // midboss3: 溶岩カメ — 8方向熱波
  midboss3: (random, boss, _target) => createRadialBullets(random, boss, 8, 3.5),
  // midboss4: 発光イカ — 拡散弾
  midboss4: (random, boss, target) => {
    const dir = normalize({ x: target.x - boss.x, y: target.y - boss.y });
    return createFanBullets(random, boss, dir, [-0.4, -0.2, 0, 0.2, 0.4], 3.5);
  },
  // midboss5: 深海サメ — 高速直線弾
  midboss5: (random, boss, target) =>
    createAimedBullets(random, boss, target, [{ offsetX: 0, speed: 6 }]),
};

/** 通常の撃つ敵の弾の形 */
const SHOT_PATTERNS: Record<ShotPattern, BulletPattern> = {
  aimed: (random, enemy, target) => createAimedBullets(random, enemy, target, [{ offsetX: 0, speed: 4.5 }]),
  fan: (random, enemy, target) => {
    const dir = normalize({ x: target.x - enemy.x, y: target.y - enemy.y });
    return createFanBullets(random, enemy, dir, [-0.35, 0, 0.35], 3.5);
  },
  ring: (random, enemy, _target, now) => createRadialBullets(random, enemy, 6, 2.5, (now / 500) % (Math.PI * 2)),
  pincer: (random, enemy, target) => {
    const dir = normalize({ x: target.x - enemy.x, y: target.y - enemy.y });
    return createFanBullets(random, enemy, dir, [-0.15, 0.15], 5.5);
  },
};

/** 敵AIモジュール */
export const enemyAi = {
  /** 敵が射撃可能か判定 */
  shouldShoot: (e: Enemy, now: number) => e.canShoot && e.y > 0 && now - e.lastShotAt > e.fireRate,

  /** 敵弾を生成（ボスはタイプ×フェーズ別パターン、ミッドボスは専用パターン） */
  createBullets: (random: RandomFn, e: Enemy, target: Position, now: number, shotPattern: ShotPattern = 'aimed') => {
    // ミッドボスパターンへディスパッチ
    const midbossKey = e.enemyType as MidbossType;
    if (midbossKey in MIDBOSS_PATTERNS) {
      return MIDBOSS_PATTERNS[midbossKey](random, e, target, now);
    }

    // ボスタイプ別パターンへディスパッチ
    const bossType: BossType = e.enemyType === 'boss' ? 'boss1' : e.enemyType as BossType;
    if (bossType in BOSS_PATTERNS) {
      const pattern = BOSS_PATTERNS[bossType];
      const phase = e.bossPhase || 1;
      const phaseFn = pattern[phase] || pattern[1];
      return phaseFn(random, e, target, now);
    }

    // 通常敵の弾生成
    return SHOT_PATTERNS[shotPattern](random, e, target, now);
  },
};

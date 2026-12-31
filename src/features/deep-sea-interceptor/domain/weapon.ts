// ============================================================================
// Deep Sea Interceptor - 武器ロジック（純粋関数）
// ============================================================================

import { entityFactory } from './entity-factory';
import type { RandomFn } from './random';
import type { Bullet, WeaponType } from './types';

// ---------------------------------------------------------------------------
// パワーレベル別設定テーブル
// ---------------------------------------------------------------------------

/** ソナーウェーブのパワーレベル別設定 */
interface SonarWaveConfig {
  spreadAngle: number;
  lifespan: number;
  damage: number;
  count: number;
}

/** パワーレベルの閾値に基づいてソナーウェーブ設定を返す */
const SONAR_WAVE_CONFIGS: { minPower: number; config: SonarWaveConfig }[] = [
  { minPower: 5, config: { spreadAngle: 0.40, lifespan: 35, damage: 4.5, count: 5 } },
  { minPower: 3, config: { spreadAngle: 0.30, lifespan: 30, damage: 3.5, count: 5 } },
  { minPower: 0, config: { spreadAngle: 0.20, lifespan: 25, damage: 2.5, count: 3 } },
];

/** minPower 降順テーブルから、パワーレベルに応じた設定値を取得する汎用関数 */
function lookupByPower<T>(table: readonly { minPower: number; value: T }[], power: number): T {
  const entry = table.find(({ minPower }) => power >= minPower);
  if (!entry) throw new Error(`パワーレベル ${power} に対応する設定が見つかりません`);
  return entry.value;
}

/** ソナーウェーブ設定テーブル */
const SONAR_WAVE_TABLE = SONAR_WAVE_CONFIGS.map(({ minPower, config }) => ({ minPower, value: config }));

/** トーピードのパワーレベル別発射角度テーブル */
const TORPEDO_ANGLES_TABLE: readonly { minPower: number; value: number[] }[] = [
  { minPower: 5, value: [-0.1, 0, 0.1, 0] },
  { minPower: 4, value: [-0.1, 0, 0.1] },
  { minPower: 3, value: [-0.1, 0.1] },
  { minPower: 0, value: [0] },
];

/** スプレッド時に、元の弾へ足すトーピードの発射角度 */
const TORPEDO_SPREAD_EXTRA_ANGLES = [-0.2, 0.2];

/** バイオミサイルのパワーレベル別発射数テーブル */
const BIO_MISSILE_COUNT_TABLE: readonly { minPower: number; value: number }[] = [
  { minPower: 5, value: 3 },
  { minPower: 3, value: 2 },
  { minPower: 0, value: 1 },
];

/**
 * 溜めた一撃の、弾1発あたりの威力（パワーレベル別）
 *
 * 溜めている間は連射できないので、連射の約1秒分にそろえる。ソナーとミサイルは複数の弾の1発分。
 */
const CHARGED_DAMAGE_TABLE: Record<WeaponType, readonly { minPower: number; value: number }[]> = {
  torpedo: [
    { minPower: 5, value: 36 },
    { minPower: 4, value: 24 },
    { minPower: 3, value: 12 },
    { minPower: 2, value: 10 },
    { minPower: 0, value: 8 },
  ],
  sonarWave: [
    { minPower: 5, value: 60 },
    { minPower: 3, value: 45 },
    { minPower: 0, value: 25 },
  ],
  bioMissile: [
    { minPower: 5, value: 3 },
    { minPower: 3, value: 2 },
    { minPower: 0, value: 1.2 },
  ],
};

// ---------------------------------------------------------------------------
// 武器生成関数
// ---------------------------------------------------------------------------

/** 武器タイプ別の射撃ロジック（純粋関数） */
export function createBulletsForWeapon(
  random: RandomFn,
  x: number,
  y: number,
  weaponType: WeaponType,
  power: number,
  hasSpread: boolean
): Bullet[] {
  const bullets: Bullet[] = [];

  switch (weaponType) {
    case 'torpedo': {
      // トーピード: power レベルに応じた弾数
      const angles = [...lookupByPower(TORPEDO_ANGLES_TABLE, power), ...(hasSpread ? TORPEDO_SPREAD_EXTRA_ANGLES : [])];
      for (const a of angles) {
        bullets.push(
          entityFactory.bullet(random, x, y - 24, {
            angle: -Math.PI / 2 + a,
            weaponType: 'torpedo',
            damage: power >= 2 && a === 0 ? 1.5 : 1,
          })
        );
      }
      break;
    }
    case 'sonarWave': {
      const { lifespan, damage } = lookupByPower(SONAR_WAVE_TABLE, power);
      if (hasSpread) {
        // スプレッド時: 後方含む全方位8方向（接近戦特化）
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * 2 * i) / 8;
          bullets.push(
            entityFactory.bullet(random, x, y, {
              angle: a,
              weaponType: 'sonarWave',
              speed: 13,
              damage,
              lifespan,
            })
          );
        }
      } else {
        // 通常: 扇状発射、高火力・射程制限あり
        const { spreadAngle, count } = lookupByPower(SONAR_WAVE_TABLE, power);
        for (let i = 0; i < count; i++) {
          const a = (i - (count - 1) / 2) * (spreadAngle / ((count - 1) / 2 || 1));
          bullets.push(
            entityFactory.bullet(random, x, y - 24, {
              angle: -Math.PI / 2 + a,
              weaponType: 'sonarWave',
              speed: 13,
              damage,
              lifespan,
            })
          );
        }
      }
      break;
    }
    case 'bioMissile': {
      // バイオミサイル: ホーミング弾
      const count = lookupByPower(BIO_MISSILE_COUNT_TABLE, power);
      const dmg = 1;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 0.2;
        bullets.push(
          entityFactory.bullet(random, x, y - 24, {
            angle: -Math.PI / 2 + offset,
            weaponType: 'bioMissile',
            speed: 9,
            damage: dmg,
            homing: true,
          })
        );
      }
      break;
    }
  }

  return bullets;
}

/** 武器タイプ別チャージショット（純粋関数） */
export function createChargedShot(
  random: RandomFn,
  x: number,
  y: number,
  weaponType: WeaponType,
  power = 1
): Bullet[] {
  const bullets: Bullet[] = [];
  const damage = lookupByPower(CHARGED_DAMAGE_TABLE[weaponType], power);

  switch (weaponType) {
    case 'torpedo':
      bullets.push(
        entityFactory.bullet(random, x, y - 24, {
          charged: true,
          weaponType: 'torpedo',
          piercing: true,
          damage,
        })
      );
      break;
    case 'sonarWave':
      // 全方位8発パルス（貫通付き）
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8;
        bullets.push(
          entityFactory.bullet(random, x, y, {
            charged: true,
            weaponType: 'sonarWave',
            angle,
            speed: 10,
            damage,
            lifespan: 40,
            piercing: true,
          })
        );
      }
      break;
    case 'bioMissile':
      // 追尾型拡散5発
      for (let i = 0; i < 5; i++) {
        const offset = (i - 2) * 0.3;
        bullets.push(
          entityFactory.bullet(random, x, y - 24, {
            charged: true,
            weaponType: 'bioMissile',
            angle: -Math.PI / 2 + offset,
            speed: 10,
            damage,
            homing: true,
          })
        );
      }
      break;
  }

  return bullets;
}

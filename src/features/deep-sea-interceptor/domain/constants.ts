// ============================================================================
// Deep Sea Interceptor - 定数定義
// ============================================================================

import type { ItemType, Difficulty, EnemyType, ShotPattern, WeaponType } from './types';

// 画面スケール係数メモ: 旧 400x560 → 新 800x1000（×2.0）
// 各定数は手動でスケーリング済み

/** ゲーム全体の設定 */
export const CONFIG = Object.freeze({
  canvas: { width: 800, height: 1000 },
  player: { size: 40, speed: 5, hitboxRatio: 0.4, maxLives: 5, maxPower: 5, maxSpeedLevel: 3 },
  bullet: {
    size: 12,
    speed: 14,
    chargedSize: 44,
    chargedSpeed: 12,
    chargedDamage: 5,
    chargeTime: 800,
  },
  enemy: { baseSize: 56, maxCount: (stage: number) => 10 + stage * 2 },
  timing: { invincibility: 2000, shield: 8000, spread: 10000 },
  spawn: { itemChance: 0.15, bossItemChance: 1, multiSpawnChance: 0.3 },
  /** アイテム吸引設定 */
  itemAttract: { range: 120, speed: 3.0, lingerTime: 3000 },
});

/** ステージ設定 */
export const STAGE_CONFIG: Record<
  number,
  // bossScore: ボスが出るステージ内の得点（STANDARD のとき。難易度ごとの値は requiredStageScore）
  {
    name: string;
    bg: string;
    types: EnemyType[];
    /** 撃つ敵の弾の形 */
    shotPattern: ShotPattern;
    rate: number;
    bossScore: number;
    gimmick: string;
    /** 面の始まりと「遊び方」に出す説明 */
    hint: string;
  }
> = {
  1: {
    name: '浅層海域',
    bg: '#0a1a2a',
    types: ['basic', 'fast'],
    shotPattern: 'aimed',
    rate: 1000,
    bossScore: 8000,
    gimmick: 'current',
    hint: '海流に流される。向きは10秒ごとに変わる',
  },
  2: {
    name: '深海防衛ライン',
    bg: '#050f1a',
    types: ['basic', 'shooter', 'fast', 'tank'],
    shotPattern: 'aimed',
    rate: 800,
    bossScore: 20000,
    gimmick: 'minefield',
    hint: '動かない機雷が増えていく。撃って壊せる',
  },
  3: {
    name: '熱水噴出域',
    bg: '#1a0a05',
    types: ['shooter', 'fast', 'tank'],
    shotPattern: 'fan',
    rate: 700,
    bossScore: 35000,
    gimmick: 'thermalVent',
    hint: '点線の帯は噴き出す予告。赤く光ったら触れない',
  },
  4: {
    name: '生物発光帯',
    bg: '#050a1a',
    types: ['fast', 'shooter', 'basic'],
    shotPattern: 'ring',
    rate: 600,
    bossScore: 50000,
    gimmick: 'bioluminescence',
    hint: '暗闇。緑の光に触れると、しばらく全体が見える',
  },
  5: {
    name: '最深部・海溝',
    bg: '#020810',
    types: ['shooter', 'fast', 'tank'],
    shotPattern: 'pincer',
    rate: 500,
    bossScore: 70000,
    gimmick: 'pressure',
    hint: '30秒たつと左右の壁が迫る。敵弾は両脇を抜ける',
  },
};

/** 敵タイプ別設定 */
export const ENEMY_CONFIG: Record<
  EnemyType,
  {
    hp: number;
    speed: number;
    points: number;
    sizeRatio: number;
    canShoot: boolean;
    fireRate: number;
  }
> = Object.freeze({
  basic: { hp: 1, speed: 2.4, points: 100, sizeRatio: 1.0, canShoot: false, fireRate: 0 },
  fast: { hp: 1, speed: 4.0, points: 150, sizeRatio: 0.9, canShoot: false, fireRate: 0 },
  shooter: { hp: 2, speed: 1.6, points: 200, sizeRatio: 1.1, canShoot: true, fireRate: 2000 },
  tank: { hp: 5, speed: 1.0, points: 300, sizeRatio: 1.4, canShoot: false, fireRate: 0 },
  boss: { hp: 80, speed: 0.7, points: 2000, sizeRatio: 3.5, canShoot: true, fireRate: 800 },
  boss1: { hp: 80, speed: 0.7, points: 2000, sizeRatio: 3.5, canShoot: true, fireRate: 800 },
  boss2: { hp: 100, speed: 0.5, points: 3000, sizeRatio: 3.8, canShoot: true, fireRate: 1000 },
  boss3: { hp: 120, speed: 0.8, points: 4000, sizeRatio: 4.0, canShoot: true, fireRate: 700 },
  boss4: { hp: 150, speed: 0.4, points: 5000, sizeRatio: 4.5, canShoot: true, fireRate: 600 },
  boss5: { hp: 200, speed: 0.5, points: 6000, sizeRatio: 5.0, canShoot: true, fireRate: 500 },
  // 機雷（Stage 2 ギミック）
  mine: { hp: 2, speed: 0, points: 50, sizeRatio: 0.8, canShoot: false, fireRate: 0 },
  // ミッドボス（各ステージ）
  midboss1: { hp: 16, speed: 1.0, points: 1000, sizeRatio: 2.0, canShoot: true, fireRate: 1200 },
  midboss2: { hp: 16, speed: 0.8, points: 1500, sizeRatio: 2.2, canShoot: true, fireRate: 1400 },
  midboss3: { hp: 16, speed: 0.9, points: 2000, sizeRatio: 2.4, canShoot: true, fireRate: 1000 },
  midboss4: { hp: 16, speed: 0.7, points: 2500, sizeRatio: 2.6, canShoot: true, fireRate: 900 },
  midboss5: { hp: 16, speed: 0.8, points: 3000, sizeRatio: 2.8, canShoot: true, fireRate: 800 },
});

/** アイテムタイプ別設定 */
export const ITEM_CONFIG: Record<ItemType, { color: string; label: string; description: string }> =
  Object.freeze({
    power: { color: '#ff6644', label: 'P', description: 'パワーアップ' },
    speed: { color: '#44ff66', label: 'S', description: 'スピードアップ' },
    shield: { color: '#4466ff', label: 'B', description: 'バリア' },
    spread: { color: '#ffff44', label: 'W', description: '3WAY' },
    bomb: { color: '#ff44ff', label: '★', description: '全滅' },
    life: { color: '#ff4444', label: '♥', description: 'ライフ+1' },
  });

/** 難易度設定 */
export const DIFFICULTY_CONFIG: Record<
  Difficulty,
  {
    label: string;
    spawnRateMultiplier: number;
    bulletSpeedMultiplier: number;
    initialLives: number;
    scoreMultiplier: number;
  }
> = Object.freeze({
  cadet: {
    label: 'CADET（初心者）',
    spawnRateMultiplier: 0.7,
    bulletSpeedMultiplier: 0.8,
    initialLives: 5,
    scoreMultiplier: 0.5,
  },
  standard: {
    label: 'STANDARD（通常）',
    spawnRateMultiplier: 1.0,
    bulletSpeedMultiplier: 1.0,
    initialLives: 3,
    scoreMultiplier: 1.0,
  },
  abyss: {
    label: 'ABYSS（上級）',
    spawnRateMultiplier: 1.3,
    bulletSpeedMultiplier: 1.2,
    initialLives: 2,
    scoreMultiplier: 2.0,
  },
});

// ================================================================
// ゲームロジック用定数（マジックナンバーの定数化）
// ================================================================

/** コンボタイマーのタイムアウト（ms） */
export const COMBO_TIMEOUT_MS = 3000;

/** ボス撃破後の待機時間（ms） */
export const BOSS_DEFEAT_DELAY_MS = 2000;

/** 海流方向の切替間隔（ms） */
export const CURRENT_CHANGE_INTERVAL_MS = 10000;

/** 海流の力の強さ */
export const CURRENT_FORCE = 0.7;

/** 海流の敵弾への影響係数 */
export const CURRENT_BULLET_FACTOR = 0.3;

/** 機雷スポーン判定間隔（ms） */
export const MINE_SPAWN_INTERVAL_MS = 3000;

/** 機雷の最大数 */
export const MINE_MAX_COUNT = 5;

/** 機雷を出さない、自機からの距離 */
export const MINE_SAFE_DISTANCE = 200;

/** 熱水柱の生成間隔（ms） */
export const THERMAL_VENT_INTERVAL_MS = 5000;

/** 熱水柱の幅 */
export const THERMAL_VENT_WIDTH = 80;

/** 熱水柱の予告時間（ms） */
export const THERMAL_VENT_WARNING_MS = 1000;

/** 熱水柱のアクティブ期間（ms） */
export const THERMAL_VENT_ACTIVE_MS = 2000;

/** 熱水柱の最大存在期間（ms） */
export const THERMAL_VENT_MAX_LIFE_MS = 3000;

/** 発光プランクトンの生成確率 */
export const BIOLUMINESCENCE_SPAWN_CHANCE = 0.03;

/** 発光プランクトンの色。ほかの粒子と見分ける印にも使う */
export const BIOLUMINESCENCE_COLOR = '#44ffaa';

/** 発光プランクトンの大きさ。暗闇の中で見つけられるように、ほかの粒子より大きくする */
export const BIOLUMINESCENCE_SIZE = 18;

/** 発光プランクトンが漂う長さ（更新の回数） */
export const BIOLUMINESCENCE_LIFE = 240;

/** 発光持続時間（ms） */
export const BIOLUMINESCENCE_DURATION_MS = 5000;

/** 発光プランクトンの検知範囲 */
export const BIOLUMINESCENCE_DETECT_RANGE = 60;

/** 水圧ギミックの開始タイミング（ms） */
export const PRESSURE_START_MS = 30000;

/** 水圧の壁の収縮速度 */
export const PRESSURE_SHRINK_RATE = 0.02;

/** 水圧の壁の最小幅係数 */
export const PRESSURE_MIN_WIDTH_RATIO = 0.6;

/** グレイズスコア基本値 */
export const GRAZE_SCORE = 50;

/** コンボ倍率の最大値 */
export const MAX_COMBO_MULTIPLIER = 5.0;

/** コンボ倍率の増加係数 */
export const COMBO_MULTIPLIER_INCREMENT = 0.1;

/** ボスのフェーズ2移行HP比率 */
export const BOSS_PHASE2_HP_RATIO = 0.67;

/** ボスのフェーズ3移行HP比率 */
export const BOSS_PHASE3_HP_RATIO = 0.33;

/** ボス名一覧 */
export const BOSS_NAMES: Record<number, string> = {
  1: 'ANGLER GUARDIAN',
  2: 'MINE LAYER',
  3: 'THERMAL DRAGON',
  4: 'LUMINOUS LEVIATHAN',
  5: 'ABYSSAL CORE',
};

// ================================================================
// Boss5（最終ボス）3段階変形用の定数
// ================================================================

/** Boss5 第1形態: 外殻が開いている時間（ms） */
export const BOSS5_SHELL_OPEN_MS = 1200;

/** Boss5 第1形態: 外殻が閉じている時間（ms） */
export const BOSS5_SHELL_CLOSE_MS = 4000;

/** Boss5 第2形態: 雑魚召喚の間隔（ms） */
export const BOSS5_SUMMON_INTERVAL_MS = 10000;

/** Boss5 第2形態: 1回あたりの召喚数 */
export const BOSS5_SUMMON_COUNT = 4;

/** Boss5 第3形態: 攻撃間隔の基準値（ms） */
export const BOSS5_PHASE3_BASE_FIRE_RATE = 500;

/** Boss5 第3形態: 攻撃間隔の下限値（ms） */
export const BOSS5_PHASE3_MIN_FIRE_RATE = 200;

/** Boss5 第3形態: 常時画面振動の強度 */
export const BOSS5_PHASE3_SCREEN_SHAKE = 50;

/** Boss5 第3形態: 赤フラッシュが発生するHP比率 */
export const BOSS5_PHASE3_FLASH_HP_RATIO = 0.15;

/** Boss5 第3形態: 赤フラッシュの強度 */
export const BOSS5_PHASE3_SCREEN_FLASH = 30;

/** Boss5 第2形態: 召喚敵のスポーン X 座標範囲 */
export const BOSS5_SUMMON_X_MIN = 100;
export const BOSS5_SUMMON_X_MAX = 700;

/** ボス撃破時の画面シェイク量 */
export const BOSS_DEFEAT_SCREEN_SHAKE = 500;

/** ボス撃破時の画面フラッシュ量 */
export const BOSS_DEFEAT_SCREEN_FLASH = 200;

/** 溜めた一撃を撃てる、溜め具合の下限 */
export const CHARGE_READY_LEVEL = 0.8;

/** 溜めた一撃でひるむ時間（ms）。この間は連射の弾が強く効く */
export const STAGGER_DURATION_MS = 1500;

/** ひるんだ直後に、動きと射撃が止まる時間（ms） */
export const STAGGER_FREEZE_MS = 300;

/** ひるんでいる間の、連射の弾の威力の倍率 */
export const STAGGER_DAMAGE_MULTIPLIER = 3;

/** 溜めた一撃が直撃したときの画面シェイク量 */
export const CHARGE_HIT_SCREEN_SHAKE = 120;

/** ステージ1で、縦に並ぶ敵を出すまでの時間（ms） */
export const CHARGE_LESSON_DELAY_MS = 5000;

/** 縦に並ぶ敵の数と間隔 */
export const CHARGE_LESSON_COUNT = 3;
export const CHARGE_LESSON_SPACING = 100;

/** ミッドボス撃破時の画面シェイク量 */
export const MIDBOSS_DEFEAT_SCREEN_SHAKE = 200;

/** ボスフェーズ変更時の画面シェイク量 */
export const BOSS_PHASE_CHANGE_SCREEN_SHAKE = 300;

/** 面の始まりの説明を出す時間（ms） */
export const STAGE_HINT_DURATION_MS = 5000;

/** WARNING演出の持続時間（ms） */
export const WARNING_DURATION_MS = 3000;

/** ボムアイテムのスコアボーナス */
export const BOMB_SCORE_BONUS = 500;

/** パワーが上限のときに、パワーアップを取ると入る得点 */
export const MAX_POWER_SCORE_BONUS = 500;

/** 武器別射撃クールダウン（ms） */
export const WEAPON_COOLDOWN: Record<WeaponType, number> = {
  torpedo: 120,
  sonarWave: 200,
  bioMissile: 200,
};

/** フレーム時間（ms） - 60fps基準 */
export const FRAME_MS = 16;

/** カラーパレット */
export const COLOR_PALETTE: {
  enemy: Record<EnemyType, string>;
  ui: Record<string, string>;
  particle: Record<string, string>;
  bullet: { enemyCore: string; enemyGlow: string; enemyEdge: string };
} = Object.freeze({
  enemy: {
    basic: '#3a8a5a',
    fast: '#5a5a8a',
    shooter: '#8a3a5a',
    tank: '#8a6a3a',
    boss: '#4a4a8a',
    boss1: '#3a6a3a',
    boss2: '#6a3a6a',
    boss3: '#8a3a1a',
    boss4: '#3a5a8a',
    boss5: '#5a2a5a',
    mine: '#8a8a3a',
    midboss1: '#6a8a3a',
    midboss2: '#3a6a8a',
    midboss3: '#8a5a1a',
    midboss4: '#5a3a8a',
    midboss5: '#8a3a3a',
  },
  ui: { primary: '#6ac', danger: '#f66', success: '#6f8', warning: '#fa0' },
  particle: {
    hit: '#88ffaa',
    charged: '#64c8ff',
    death: '#aaffcc',
    damage: '#ff6666',
    bomb: '#ffff88',
  },
  // 敵弾の役割色: 白コア＋暖色グロー＋濃い縁で背景・発光に埋もれさせない
  bullet: { enemyCore: '#ffffff', enemyGlow: '#ff5544', enemyEdge: '#a32020' },
});

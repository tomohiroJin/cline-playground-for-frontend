// ============================================================================
// Deep Sea Interceptor - 敵の出現と1フレームの更新
// ============================================================================

import {
  CONFIG, STAGE_CONFIG, DIFFICULTY_CONFIG, BOSS_PHASE2_HP_RATIO, BOSS_PHASE3_HP_RATIO,
  BOSS_PHASE_CHANGE_SCREEN_SHAKE, FRAME_MS, BOSS5_SHELL_OPEN_MS, BOSS5_SHELL_CLOSE_MS,
  BOSS5_SUMMON_INTERVAL_MS, BOSS5_SUMMON_COUNT, BOSS5_PHASE3_BASE_FIRE_RATE,
  BOSS5_PHASE3_MIN_FIRE_RATE, BOSS5_PHASE3_SCREEN_SHAKE, BOSS5_PHASE3_FLASH_HP_RATIO,
  BOSS5_PHASE3_SCREEN_FLASH, BOSS5_SUMMON_X_MIN, BOSS5_SUMMON_X_MAX,
  CHARGE_LESSON_COUNT, CHARGE_LESSON_DELAY_MS, CHARGE_LESSON_SPACING,
} from './constants';
import { isBoss, isMidboss, isStaggerFrozen } from './enemy';
import { enemyAi } from './enemy-ai';
import { getEnemyVisual } from './enemy-visual';
import { entityFactory } from './entity-factory';
import { movementStrategies } from './movement';
import { randomRange, randomChoice } from './random';
import { requiredStageScore } from './stage-progression';
import type { EnemyMovementKey } from './enemy-visual';
import type { RandomFn } from './random';
import type { GameState, UiState, Difficulty, Enemy, EnemyType, AudioEvent } from './types';

/** 敵エンティティの移動関数型 */
type EnemyMoveFn = (e: Enemy) => Enemy;

/** 動きキー → 移動戦略の対応表 */
const MOVEMENT_BY_KEY: Record<EnemyMovementKey, EnemyMoveFn> = {
  straight: movementStrategies.straight,
  sine: movementStrategies.sine,
  drift: movementStrategies.drift,
  weave: movementStrategies.weave,
};

/** 敵タイプから移動戦略を取得 */
export function getMovementStrategy(enemyType: EnemyType | string): EnemyMoveFn {
  if (enemyType === 'boss' || enemyType.startsWith('boss') || enemyType.startsWith('midboss')) {
    return movementStrategies.boss;
  }
  // 通常敵4種は ENEMY_VISUALS の型別割り当てを使う
  const visual = getEnemyVisual(enemyType);
  if (visual) {
    return MOVEMENT_BY_KEY[visual.movement];
  }
  // 機雷は出た場所から動かない（速さは 0）
  return movementStrategies.straight;
}

/** Boss5 の各フェーズに応じた特殊処理を適用 */
export function updateBoss5State(
  random: RandomFn,
  e: Enemy,
  gd: GameState,
  now: number,
  currentUi: UiState,
  summonedEnemies: Enemy[]
): void {
  // 第1形態: 外殻の開閉
  if (e.bossPhase === 1) {
    const shellTimer = now - (e.shellToggleTime ?? 0);
    const isOpen = e.shellOpen ?? false;
    if (isOpen && shellTimer > BOSS5_SHELL_OPEN_MS) {
      e.shellOpen = false;
      e.shellToggleTime = now;
    } else if (!isOpen && shellTimer > BOSS5_SHELL_CLOSE_MS) {
      e.shellOpen = true;
      e.shellToggleTime = now;
    }
  }
  // 第2形態: 雑魚召喚
  if (e.bossPhase === 2) {
    const lastSummon = e.lastSummonTime ?? 0;
    if (now - lastSummon > BOSS5_SUMMON_INTERVAL_MS) {
      e.lastSummonTime = now;
      for (let i = 0; i < BOSS5_SUMMON_COUNT; i++) {
        summonedEnemies.push(
          entityFactory.enemy(random, 'basic', randomRange(random, BOSS5_SUMMON_X_MIN, BOSS5_SUMMON_X_MAX), -60, currentUi.stage)
        );
      }
    }
  }
  // 第3形態: HP依存の攻撃間隔短縮 + 常時画面微振動
  if (e.bossPhase === 3) {
    const hpRatio = e.hp / e.maxHp;
    e.fireRate = Math.max(
      BOSS5_PHASE3_MIN_FIRE_RATE,
      Math.floor(BOSS5_PHASE3_BASE_FIRE_RATE * (0.5 + hpRatio * 0.5))
    );
    gd.screenShake = Math.max(gd.screenShake, BOSS5_PHASE3_SCREEN_SHAKE);
    if (hpRatio < BOSS5_PHASE3_FLASH_HP_RATIO) {
      gd.screenFlash = Math.max(gd.screenFlash, BOSS5_PHASE3_SCREEN_FLASH);
    }
  }
}

/** 単一の敵エンティティを更新（フェーズ遷移・Boss5特殊処理・移動・射撃） */
export function updateSingleEnemy(
  random: RandomFn,
  e: Enemy,
  gd: GameState,
  now: number,
  currentUi: UiState,
  audioEvents: AudioEvent[],
  summonedEnemies: Enemy[]
): Enemy {
  // Boss5 特殊処理（フェーズ遷移前に実行し、外殻開閉等がスキップされないようにする）
  if (e.enemyType === 'boss5') {
    updateBoss5State(random, e, gd, now, currentUi, summonedEnemies);
  }

  // ボスのフェーズ遷移チェック（3フェーズ対応）
  if (isBoss(e) && e.bossPhase === 1 && e.hp <= e.maxHp * BOSS_PHASE2_HP_RATIO) {
    e.bossPhase = 2;
    audioEvents.push({ name: 'bossPhaseChange' });
    gd.enemyBullets = [];
    gd.screenShake = BOSS_PHASE_CHANGE_SCREEN_SHAKE;
  }
  if (isBoss(e) && e.bossPhase === 2 && e.hp <= e.maxHp * BOSS_PHASE3_HP_RATIO) {
    e.bossPhase = 3;
    audioEvents.push({ name: 'bossPhaseChange' });
    gd.enemyBullets = [];
    gd.screenShake = BOSS_PHASE_CHANGE_SCREEN_SHAKE;
  }

  if (isStaggerFrozen(e, now)) return e;

  // 移動戦略取得
  const moveFn = getMovementStrategy(e.enemyType);
  const next = moveFn(e);
  if (enemyAi.shouldShoot(e, now)) {
    next.lastShotAt = now;
    const { bulletSpeedMultiplier } = DIFFICULTY_CONFIG[currentUi.difficulty];
    gd.enemyBullets.push(
      ...enemyAi.createBullets(random, next, gd.player, now, STAGE_CONFIG[currentUi.stage].shotPattern)
        .map(b => ({ ...b, vx: b.vx * bulletSpeedMultiplier, vy: b.vy * bulletSpeedMultiplier }))
    );
  }
  return next;
}

/** ステージ1の序盤に、溜めた一撃でまとめて貫ける、縦に並ぶ敵を1組だけ出す */
function spawnChargeLesson(random: RandomFn, gd: GameState, stage: number, now: number): void {
  if (stage !== 1 || gd.chargeLessonTime > 0 || now - gd.gameStartTime < CHARGE_LESSON_DELAY_MS) return;
  gd.chargeLessonTime = now;
  for (let i = 0; i < CHARGE_LESSON_COUNT; i++) {
    gd.enemies.push(entityFactory.enemy(random, 'tank', CONFIG.canvas.width / 2, -40 - i * CHARGE_LESSON_SPACING, stage));
  }
}

/** 敵のスポーン処理（通常敵・ミッドボス・ボスWARNING） */
export function spawnEnemies(
  random: RandomFn,
  gd: GameState,
  stg: typeof STAGE_CONFIG[number],
  diffConfig: typeof DIFFICULTY_CONFIG[Difficulty],
  currentUi: UiState,
  now: number,
  audioEvents: AudioEvent[]
): void {
  if (gd.bossDefeated || gd.bossWarning) return;

  spawnChargeLesson(random, gd, currentUi.stage, now);

  gd.spawnTimer += FRAME_MS;
  if (gd.spawnTimer > stg.rate / diffConfig.spawnRateMultiplier && gd.enemies.length < CONFIG.enemy.maxCount(currentUi.stage)) {
    gd.enemies.push(
      entityFactory.enemy(
        random,
        randomChoice(random, stg.types),
        randomRange(random, 60, 740),
        -80,
        currentUi.stage
      )
    );
    gd.spawnTimer = 0;
  }
  // ステージ内スコア（累計スコア - ステージ開始時スコア）
  const stageScore = currentUi.score - gd.stageStartScore;
  const bossScore = requiredStageScore(currentUi.stage, currentUi.difficulty);

  // ミッドボススポーン
  if (
    !gd.midBossSpawned &&
    stageScore >= bossScore * 0.5 &&
    !gd.enemies.some(e => isMidboss(e))
  ) {
    const midbossType = `midboss${currentUi.stage}` as EnemyType;
    gd.enemies.push(entityFactory.enemy(random, midbossType, 400, -100, currentUi.stage));
    gd.midBossSpawned = true;
  }
  // ボスWARNING開始
  if (
    stageScore >= bossScore &&
    !gd.bossWarning &&
    !gd.enemies.some(e => isBoss(e))
  ) {
    gd.bossWarning = true;
    gd.bossWarningStartTime = now;
    audioEvents.push({ name: 'warning' });
  }
}

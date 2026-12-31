// ============================================================================
// Deep Sea Interceptor - 1フレームの更新
// ============================================================================

import { processBulletEnemyCollisions } from './bullet-enemy-collision';
import {
  CONFIG, STAGE_CONFIG, DIFFICULTY_CONFIG, COMBO_TIMEOUT_MS, MAX_COMBO_MULTIPLIER,
  COMBO_MULTIPLIER_INCREMENT, WARNING_DURATION_MS, FRAME_MS,
} from './constants';
import { updateSingleEnemy, spawnEnemies } from './enemy-update';
import { entityFactory } from './entity-factory';
import { movementStrategies } from './movement';
import { processItemCollection, processPlayerDamage, processGraze } from './player-contact';
import { resolvePlayerInput, updatePlayerPosition, clampToPlayArea } from './player-control';
import { applyStageGimmick } from './stage-gimmicks';
import { checkStageProgression } from './stage-progression';
import type { RandomFn } from './random';
import type { GameState, UiState, Enemy, EnemyType, AudioEvent } from './types';

/** ゲームループ内の1フレーム更新を処理 */
export interface FrameResult {
  uiState: UiState;
  event: 'none' | 'gameover' | 'stageCleared' | 'ending';
}

/** エンティティ（弾・敵弾・パーティクル・アイテム）の移動更新 */
function updateEntities(gd: GameState, _now: number): void {
  gd.bullets = gd.bullets
    .map(b => {
      if (b.lifespan !== undefined) b = { ...b, lifespan: b.lifespan - 1 };
      if (b.homing) return movementStrategies.homing(b, gd.enemies);
      return movementStrategies.bullet(b);
    })
    .filter(b => b.y > -40 && b.y < CONFIG.canvas.height + 40 && (b.lifespan === undefined || b.lifespan > 0));
  gd.enemyBullets = gd.enemyBullets
    .map(movementStrategies.enemyBullet)
    .filter(b => b.y < CONFIG.canvas.height + 30 && b.x > -30 && b.x < CONFIG.canvas.width + 30);
  gd.particles = gd.particles.map(movementStrategies.particle).filter(p => p.life > 0);
  // アイテム: 吸引 + 画面下部滞留
  gd.items = gd.items.map(i => {
    const dx = gd.player.x - i.x;
    const dy = gd.player.y - i.y;
    const dist = Math.hypot(dx, dy);
    // 吸引範囲内なら引き寄せる
    if (dist < CONFIG.itemAttract.range && dist > 0) {
      const factor = CONFIG.itemAttract.speed / dist;
      return { ...i, x: i.x + dx * factor, y: i.y + dy * factor };
    }
    return movementStrategies.item(i);
  }).filter(i => i.y < CONFIG.canvas.height + 60);
}

/** 回が終わったときの最高得点。練習の得点は数えない */
const nextHighScore = ({ score, highScore, isPractice }: UiState): number =>
  isPractice ? highScore : Math.max(score, highScore);

/** 1フレームのゲーム状態を更新 */
export function updateFrame(
  random: RandomFn,
  gd: GameState,
  uiState: UiState,
  now: number,
  audioPlay: (name: string) => void
): FrameResult {
  const stg = STAGE_CONFIG[uiState.stage];
  const diffConfig = DIFFICULTY_CONFIG[uiState.difficulty];
  let currentUi = { ...uiState };
  let event: FrameResult['event'] = 'none';
  const audioEvents: AudioEvent[] = [];

  // 演出タイマー減衰
  if (gd.screenShake > 0) gd.screenShake = Math.max(0, gd.screenShake - FRAME_MS);
  if (gd.screenFlash > 0) gd.screenFlash = Math.max(0, gd.screenFlash - FRAME_MS);

  // WARNING演出チェック
  if (gd.bossWarning) {
    if (now - gd.bossWarningStartTime > WARNING_DURATION_MS) {
      gd.bossWarning = false;
      const bossType = `boss${currentUi.stage}` as EnemyType;
      gd.enemies.push(entityFactory.enemy(random, bossType, 400, -120, currentUi.stage));
      audioEvents.push({ name: 'bossAppear' });
    }
  }

  // 泡の更新
  if (random() < 0.07 && gd.bubbles.length < 35) gd.bubbles.push(entityFactory.bubble(random));
  gd.bubbles = gd.bubbles
    .map(movementStrategies.bubble)
    .filter(b => b.y > -10 && b.opacity > 0);

  // プレイヤー移動
  const input = resolvePlayerInput(gd.keys, gd.input);
  const speed = CONFIG.player.speed + (currentUi.speedLevel || 0);
  const newPos = updatePlayerPosition(gd.player, input, speed);
  gd.player.x = newPos.x;
  gd.player.y = newPos.y;

  // チャージ
  if (gd.charging) gd.chargeLevel = Math.min(1, (now - gd.chargeStartTime) / 800);

  // 環境ギミック適用
  applyStageGimmick(random, gd, now, currentUi.stage, stg.gimmick);
  // ギミック適用後もプレイヤーが画面内に収まるよう再clamp
  Object.assign(gd.player, clampToPlayArea(gd.player));

  // 敵スポーン
  spawnEnemies(random, gd, stg, diffConfig, currentUi, now, audioEvents);

  // エンティティ更新
  updateEntities(gd, now);

  // Boss5 第2形態の雑魚召喚用（イテレーション中の push を回避）
  const summonedEnemies: Enemy[] = [];

  // 敵の個別更新（フェーズ遷移・Boss5特殊処理・移動・射撃）
  gd.enemies = gd.enemies
    .map(e => updateSingleEnemy(random, e, gd, now, currentUi, audioEvents, summonedEnemies))
    .filter(e => e.y < CONFIG.canvas.height + 60);

  // 召喚された雑魚敵を追加（map完了後に安全に追加）
  if (summonedEnemies.length > 0) {
    gd.enemies.push(...summonedEnemies);
  }

  // 衝突判定: 弾 → 敵
  const collisionResult = processBulletEnemyCollisions(random, gd.bullets, gd.enemies, gd.combo, diffConfig, now);
  gd.bullets = collisionResult.bullets;
  gd.enemies = collisionResult.enemies;
  gd.combo = collisionResult.comboState.combo;
  gd.comboTimer = collisionResult.comboState.comboTimer || gd.comboTimer;
  gd.maxCombo = Math.max(gd.maxCombo, collisionResult.comboState.maxCombo);
  gd.items.push(...collisionResult.items);
  gd.particles.push(...collisionResult.particles);
  audioEvents.push(...collisionResult.audioEvents);
  if (collisionResult.bossDefeated) {
    gd.bossDefeated = true;
    gd.bossDefeatedTime = now;
  }
  if (collisionResult.chargeImpact) gd.chargeImpact = collisionResult.chargeImpact;
  if (collisionResult.screenShake > gd.screenShake) gd.screenShake = collisionResult.screenShake;
  if (collisionResult.screenFlash > gd.screenFlash) gd.screenFlash = collisionResult.screenFlash;
  currentUi = {
    ...currentUi,
    score: currentUi.score + collisionResult.scoreDelta,
    combo: gd.combo,
    multiplier: Math.min(MAX_COMBO_MULTIPLIER, 1.0 + gd.combo * COMBO_MULTIPLIER_INCREMENT),
    maxCombo: gd.maxCombo,
  };

  // 衝突判定: プレイヤー → アイテム
  const itemResult = processItemCollection(gd.player, gd.items, currentUi, gd.enemies, now);
  gd.items = itemResult.remainingItems;
  gd.enemies = itemResult.enemies;
  currentUi = { ...currentUi, ...itemResult.uiChanges };
  audioEvents.push(...itemResult.audioEvents);
  if (itemResult.clearBullets) gd.enemyBullets = [];

  // グレイズ判定（被弾判定前に実施）
  if (!gd.invincible && now > (currentUi.shieldEndTime || 0)) {
    const grazeResult = processGraze(gd.player, gd.enemyBullets, gd.grazedBulletIds, gd.combo, currentUi, now);
    gd.grazeCount += grazeResult.grazeCount;
    gd.grazedBulletIds = grazeResult.newGrazedIds;
    if (grazeResult.comboTimer) gd.comboTimer = grazeResult.comboTimer;
    if (grazeResult.grazeFlashTime) gd.grazeFlashTime = grazeResult.grazeFlashTime;
    currentUi = {
      ...currentUi,
      score: currentUi.score + grazeResult.scoreDelta,
      grazeCount: gd.grazeCount,
    };
    audioEvents.push(...grazeResult.audioEvents);
  }

  // 衝突判定: プレイヤー → 敵/敵弾/熱水柱
  const damageResult = processPlayerDamage(gd.player, gd.enemies, gd.enemyBullets, {
    invincible: gd.invincible,
    invincibleEndTime: gd.invincibleEndTime,
    shieldEndTime: currentUi.shieldEndTime || 0,
    lives: currentUi.lives,
    combo: gd.combo,
  }, now, gd.thermalVents);
  audioEvents.push(...damageResult.audioEvents);
  if (damageResult.hit) {
    gd.lastDamageCause = damageResult.cause;
    gd.combo = 0;
    currentUi = { ...currentUi, combo: 0, multiplier: 1.0 };
    currentUi.lives -= damageResult.livesLost;
    currentUi.power = Math.max(1, currentUi.power - damageResult.livesLost);
    gd.livesLost += damageResult.livesLost;
    if (damageResult.event === 'gameover') {
      event = 'gameover';
      currentUi.highScore = nextHighScore(currentUi);
    } else {
      gd.invincible = damageResult.invincible;
      gd.invincibleEndTime = damageResult.invincibleEndTime;
    }
  }
  if (gd.invincible && now > gd.invincibleEndTime) gd.invincible = false;

  // コンボタイマー切れ判定
  if (gd.combo > 0 && now - gd.comboTimer > COMBO_TIMEOUT_MS) {
    gd.combo = 0;
    currentUi = { ...currentUi, combo: 0, multiplier: 1.0 };
  }

  // 画面外に出た敵弾のグレイズIDをクリーンアップ
  const activeEnemyBulletIds = new Set(gd.enemyBullets.map(b => b.id));
  gd.grazedBulletIds.forEach(id => {
    if (!activeEnemyBulletIds.has(id)) gd.grazedBulletIds.delete(id);
  });

  // ステージクリア判定
  const stageResult = checkStageProgression(
    gd.bossDefeated, gd.bossDefeatedTime, currentUi.stage,
    currentUi.score, gd.maxCombo, gd.grazeCount, now
  );
  if (stageResult.event === 'stageCleared') {
    currentUi.score += stageResult.bonus;
    currentUi.stage = stageResult.nextStage;
    gd.bossDefeated = false;
    gd.enemies = [];
    gd.enemyBullets = [];
    gd.midBossSpawned = false;
    gd.stageClearTime = now;
    // ギミック状態リセット
    gd.thermalVents = [];
    gd.thermalVentTimer = 0;
    gd.luminescence = false;
    gd.pressureBounds = { left: 0, right: CONFIG.canvas.width };
    // ステージ開始スコアを記録（次ステージのボス判定用）
    gd.stageStartScore = currentUi.score;
    gd.stageEntry = { power: currentUi.power, speedLevel: currentUi.speedLevel };
    audioEvents.push({ name: 'stageClear' });
    event = 'stageCleared';
  } else if (stageResult.event === 'ending') {
    event = 'ending';
    currentUi.highScore = nextHighScore(currentUi);
  }

  // 集約した AudioEvent を一括再生（副作用を関数末尾に集約）
  audioEvents.forEach(e => audioPlay(e.name));

  return { uiState: currentUi, event };
}

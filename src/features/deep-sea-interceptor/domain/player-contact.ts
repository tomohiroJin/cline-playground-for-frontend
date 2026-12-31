// ============================================================================
// Deep Sea Interceptor - プレイヤーに触れたもの（アイテム・被弾・グレイズ）
// ============================================================================

import { collision } from './collision';
import {
  CONFIG, GRAZE_SCORE, MAX_COMBO_MULTIPLIER, COMBO_MULTIPLIER_INCREMENT,
  BOMB_SCORE_BONUS, MAX_POWER_SCORE_BONUS,
} from './constants';
import { isBoss } from './enemy';
import type { DamageCause, UiState, Enemy, EnemyBullet, Item, Position, AudioEvent, ThermalVent } from './types';

/** アイテム収集結果 */
export interface ItemCollectionResult {
  remainingItems: Item[];
  uiChanges: Partial<UiState>;
  enemies: Enemy[];
  audioEvents: AudioEvent[];
  clearBullets: boolean;
}

/** アイテム収集処理（純粋関数） */
export function processItemCollection(
  player: Position,
  items: Item[],
  uiState: UiState,
  enemies: Enemy[],
  now: number,
): ItemCollectionResult {
  const audioEvents: AudioEvent[] = [];
  // UiState の完全コピーを作成（元の uiState を変更しない）
  const updatedUi: UiState = { ...uiState };
  let clearBullets = false;
  // 敵 HP のコピー
  const updatedEnemies = enemies.map(e => ({ ...e }));

  const remainingItems = items.filter(i => {
    if (collision.playerItem(player, i)) {
      audioEvents.push({ name: 'item' });
      if (i.itemType === 'power') {
        if (updatedUi.power < CONFIG.player.maxPower) updatedUi.power += 1;
        else updatedUi.score += MAX_POWER_SCORE_BONUS;
      }
      if (i.itemType === 'shield') {
        // テストモードの終わらないシールドを、短くしない
        updatedUi.shieldEndTime = Math.max(updatedUi.shieldEndTime, now + CONFIG.timing.shield);
      }
      if (i.itemType === 'speed')
        updatedUi.speedLevel = Math.min(3, (updatedUi.speedLevel || 0) + 1);
      if (i.itemType === 'life')
        updatedUi.lives = updatedUi.testMode
          ? updatedUi.lives + 1
          : Math.min(CONFIG.player.maxLives, updatedUi.lives + 1);
      if (i.itemType === 'spread') {
        updatedUi.spreadTime = Math.max(updatedUi.spreadTime, now + CONFIG.timing.spread);
      }
      if (i.itemType === 'bomb') {
        updatedEnemies.forEach(e => {
          if (!isBoss(e)) e.hp = 0;
        });
        clearBullets = true;
        updatedUi.score = updatedUi.score + BOMB_SCORE_BONUS;
      }
      return false;
    }
    return true;
  });

  return { remainingItems, uiChanges: updatedUi, enemies: updatedEnemies, audioEvents, clearBullets };
}

/** プレイヤーダメージ結果 */
export interface DamageResult {
  hit: boolean;
  livesLost: number;
  invincible: boolean;
  invincibleEndTime: number;
  comboReset: boolean;
  event: 'none' | 'gameover';
  audioEvents: AudioEvent[];
  /** 当たったもの。当たっていなければ undefined */
  cause?: DamageCause;
}

/** 自機に当たっているものを探す */
function findDamageCause(
  player: Position, enemies: Enemy[], enemyBullets: EnemyBullet[], thermalVents: ThermalVent[],
): DamageCause | undefined {
  if (enemyBullets.some(b => collision.playerEnemyBullet(player, b))) return 'bullet';
  if (thermalVents.some(v => collision.playerThermalVent(player, v))) return 'vent';
  const enemy = enemies.find(e => collision.playerEnemy(player, e));
  if (!enemy) return undefined;
  return enemy.enemyType === 'mine' ? 'mine' : 'body';
}

/** プレイヤーダメージ処理（純粋関数） */
export function processPlayerDamage(
  player: Position,
  enemies: Enemy[],
  enemyBullets: EnemyBullet[],
  state: {
    invincible: boolean;
    invincibleEndTime: number;
    shieldEndTime: number;
    lives: number;
    combo: number;
  },
  now: number,
  thermalVents: ThermalVent[] = [],
): DamageResult {
  const audioEvents: AudioEvent[] = [];

  // 無敵中またはシールド中はダメージなし
  if (state.invincible || now <= state.shieldEndTime) {
    return {
      hit: false,
      livesLost: 0,
      invincible: state.invincible,
      invincibleEndTime: state.invincibleEndTime,
      comboReset: false,
      event: 'none',
      audioEvents,
    };
  }

  const cause = findDamageCause(player, enemies, enemyBullets, thermalVents);

  if (!cause) {
    return {
      hit: false,
      livesLost: 0,
      invincible: state.invincible,
      invincibleEndTime: state.invincibleEndTime,
      comboReset: false,
      event: 'none',
      audioEvents,
    };
  }

  audioEvents.push({ name: 'destroy' });
  const newLives = state.lives - 1;
  const isGameOver = newLives <= 0;

  return {
    hit: true,
    livesLost: 1,
    invincible: !isGameOver,
    invincibleEndTime: isGameOver ? state.invincibleEndTime : now + CONFIG.timing.invincibility,
    comboReset: true,
    event: isGameOver ? 'gameover' : 'none',
    audioEvents,
    cause,
  };
}

/** グレイズ結果 */
export interface GrazeResult {
  grazeCount: number;
  scoreDelta: number;
  newGrazedIds: Set<number>;
  comboTimer: number;
  grazeFlashTime: number;
  audioEvents: AudioEvent[];
}

/** グレイズ判定処理（純粋関数） */
export function processGraze(
  player: Position,
  enemyBullets: EnemyBullet[],
  grazedBulletIds: Set<number>,
  currentCombo: number,
  uiState: UiState,
  now: number,
): GrazeResult {
  const audioEvents: AudioEvent[] = [];
  const newGrazedIds = new Set(grazedBulletIds);
  let grazeCount = 0;
  let scoreDelta = 0;
  let comboTimer = 0;
  let grazeFlashTime = 0;

  enemyBullets.forEach(b => {
    if (!newGrazedIds.has(b.id) && collision.graze(player, b)) {
      newGrazedIds.add(b.id);
      grazeCount++;
      comboTimer = now;
      grazeFlashTime = now;
      const multiplier = Math.min(MAX_COMBO_MULTIPLIER, 1.0 + currentCombo * COMBO_MULTIPLIER_INCREMENT);
      scoreDelta += Math.floor(GRAZE_SCORE * multiplier);
      audioEvents.push({ name: 'graze' });
    }
  });

  return { grazeCount, scoreDelta, newGrazedIds, comboTimer, grazeFlashTime, audioEvents };
}

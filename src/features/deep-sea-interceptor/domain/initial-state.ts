// ============================================================================
// Deep Sea Interceptor - 初期状態
// ============================================================================

import { CONFIG } from './constants';
import type { GameState, UiState } from './types';

/** 初期ゲーム状態を生成 */
export const createInitialGameState = (): GameState => ({
  player: { x: CONFIG.canvas.width / 2, y: CONFIG.canvas.height - 160 },
  bullets: [],
  enemies: [],
  enemyBullets: [],
  items: [],
  particles: [],
  bubbles: [],
  charging: false,
  chargeLevel: 0,
  chargeStartTime: 0,
  lastShotTime: 0,
  spawnTimer: 0,
  bossDefeated: false,
  bossDefeatedTime: 0,
  invincible: false,
  invincibleEndTime: 0,
  input: { dx: 0, dy: 0 },
  keys: {},
  combo: 0,
  comboTimer: 0,
  maxCombo: 0,
  livesLost: 0,
  grazeCount: 0,
  grazedBulletIds: new Set(),
  gameStartTime: 0,
  // 演出用
  bossWarning: false,
  bossWarningStartTime: 0,
  screenShake: 0,
  screenFlash: 0,
  stageClearTime: 0,
  grazeFlashTime: 0,
  // ミッドボス用
  midBossSpawned: false,
  // 環境ギミック用
  currentDirection: 1,
  currentChangeTime: 0,
  thermalVents: [],
  thermalVentTimer: 0,
  luminescence: false,
  luminescenceEndTime: 0,
  pressureBounds: { left: 0, right: CONFIG.canvas.width },
  stageStartScore: 0,
  chargeLessonTime: 0,
  stageEntry: { power: 1, speedLevel: 0 },
});

/** 初期UI状態を生成 */
export const createInitialUiState = (highScore = 0): UiState => ({
  stage: 1,
  score: 0,
  lives: 3,
  highScore,
  power: 1,
  spreadTime: 0,
  shieldEndTime: 0,
  speedLevel: 0,
  combo: 0,
  multiplier: 1.0,
  grazeCount: 0,
  maxCombo: 0,
  difficulty: 'standard' as const,
  weaponType: 'torpedo' as const,
  testMode: false,
  isPractice: false,
});

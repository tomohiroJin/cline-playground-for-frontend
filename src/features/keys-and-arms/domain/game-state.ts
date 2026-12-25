/**
 * ゲーム状態の初期化ファクトリ
 *
 * engine.ts の game オブジェクト生成を委譲する。
 * 入力オブジェクト（kd, jp）は外部から注入し共有する。
 * ハイスコアと遊んだ記録は StorageRepository 経由で注入される。
 */

import type { GameState } from './types/game-state';
import { EMPTY_RECORDS } from './records';
import type { GameRecords } from './records';
import { createInitialCaveState } from './initial-cave-state';
import { createInitialPrairieState } from './initial-prairie-state';
import { createInitialBossState } from './initial-boss-state';

/** 初期ゲーム状態を生成（全フィールドが型的に完全な GameState） */
export function createInitialGameState(
  kd: Record<string, boolean>,
  jp: Record<string, boolean>,
  highScore = 0,
  records: GameRecords = EMPTY_RECORDS,
): GameState {
  return {
    // 全体状態
    state: 'title',
    loop: 1,
    score: 0,
    dispScore: 0,
    stageScores: { cave: 0, grass: 0, boss: 0 },
    hp: 3,
    maxHp: 3,
    tick: 0,
    beatCtr: 0,
    beatNum: 0,
    beatPulse: 0,
    noDmg: true,
    hurtFlash: 0,
    shakeT: 0,
    hitStop: 0,
    hi: highScore,
    records,
    resetConfirm: 0,
    earnedShields: 0,
    bgmBeat: 0,
    paused: false,
    helpPage: 0,

    // 入力
    jp,
    kd,

    // トランジション
    transition: { t: 0, txt: '', fn: undefined, sub: '', tip: '', hold: 0 },
    shownTips: [],

    // タイトル画面
    blink: 0,
    cheatBuf: '',

    // エンディング
    e1T: 0,
    teT: 0,

    // ステージ状態（各ステージ init で完全初期化される）
    cav: createInitialCaveState(),
    grs: createInitialPrairieState(),
    bos: createInitialBossState(),
  };
}

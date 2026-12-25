/**
 * KEYS & ARMS — ビート進行・ダメージ・画面切替の開始
 */
import { TRANSITION_TOTAL, TIP_HOLD, BEAT_PULSE_DURATION, HURT_FLASH_DURATION, SHAKE_DURATION } from '../domain/constants';
import { difficulty } from '../domain/difficulty';
import { mergeRecords } from '../domain/records';
import type { GameRecords } from '../domain/records';
import type { GameState } from '../domain/types/game-state';
import type { AudioModule } from './ports/audio';
import type { GameStorageRepository } from './ports/storage';

/** ゲーム進行の操作（createGameFlow の戻り値型） */
export interface GameFlow {
  beatLength(): number;
  twoBeatDuration(): number;
  doHurt(): void;
  /** 得点を足す（遊んでいるステージの内訳にも足す） */
  addScore(points: number): void;
  /** 遊んだ記録を更新する。良くなったときだけ保存する */
  record(patch: Partial<GameRecords>): void;
  doBeat(): boolean;
  /** 画面切替を始める。tip（要点の1行）は、初めて出すときだけ止めて見せる */
  transTo(text: string, fn: (() => void) | undefined, sub?: string, tip?: string): void;
}

/**
 * ゲーム進行の操作を生成する
 * @param game ゲーム状態
 * @param audio オーディオモジュール
 * @param storage ストレージリポジトリ
 */
export function createGameFlow(game: GameState, audio: AudioModule, storage: GameStorageRepository): GameFlow {
  const { tn } = audio;

  /** ビート長（現在のループの） */
  function beatLength(): number { return difficulty.beatLength(game.loop); }

  /** 2ビート分の持続時間 */
  function twoBeatDuration(): number { return beatLength() * 2; }

  /** ダメージ処理 */
  function doHurt(): void {
    game.hp--;
    game.noDmg = false;
    game.hurtFlash = HURT_FLASH_DURATION;
    game.shakeT = SHAKE_DURATION;
    audio.sfx.hit();
    if (game.hp <= 0) {
      game.state = 'over';
      game.blink = 0; // 倒れた直後の連打でやり直さないよう、演出を最初から見せる
      audio.sfx.over();
      if (game.score > game.hi) { game.hi = game.score; storage.setHighScore(game.hi); }
    }
  }

  /** 得点を足す */
  function addScore(points: number): void {
    game.score += points;
    const { state } = game;
    if (state === 'cave' || state === 'grass' || state === 'boss') game.stageScores[state] += points;
  }

  /** 遊んだ記録を更新する */
  function record(patch: Partial<GameRecords>): void {
    const next = mergeRecords(game.records, patch);
    if (next === game.records) return;
    game.records = next;
    storage.setRecords(next);
  }

  /** ビート進行 */
  function doBeat(): boolean {
    game.beatCtr++;
    if (game.beatCtr >= beatLength()) {
      game.beatCtr = 0;
      game.beatNum++;
      audio.sfx.tick();
      audio.bgmTick();
      game.beatPulse = BEAT_PULSE_DURATION;
      return true;
    }
    return false;
  }

  /** トランジション開始 */
  function transTo(t: string, fn: (() => void) | undefined, sub = '', tip = ''): void {
    const isNewTip = tip !== '' && !game.shownTips.includes(tip);
    if (isNewTip) game.shownTips.push(tip);
    game.transition = { t: TRANSITION_TOTAL, txt: t, fn, sub, tip: isNewTip ? tip : '', hold: isNewTip ? TIP_HOLD : 0 }; game.bgmBeat = 0;
    if (tn) tn(200, .15, 'triangle', .03);
  }

  return { beatLength, twoBeatDuration, doHurt, addScore, record, doBeat, transTo };
}

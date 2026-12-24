/**
 * KEYS & ARMS — ビート進行・ダメージ・画面切替の開始
 */
import { TRANSITION_TOTAL, BEAT_PULSE_DURATION, HURT_FLASH_DURATION, SHAKE_DURATION } from '../domain/constants';
import { Difficulty } from '../domain/difficulty';
import type { GameState } from '../domain/types/game-state';
import type { AudioModule } from './ports/audio';
import type { GameStorageRepository } from './ports/storage';

/** ゲーム進行の操作（createGameFlow の戻り値型） */
export interface GameFlow {
  BL(): number;
  twoBeatDuration(): number;
  doHurt(): void;
  doBeat(): boolean;
  transTo(text: string, fn: (() => void) | undefined, sub?: string): void;
}

/**
 * ゲーム進行の操作を生成する
 * @param G ゲーム状態
 * @param audio オーディオモジュール
 * @param storage ストレージリポジトリ
 */
export function createGameFlow(G: GameState, audio: AudioModule, storage: GameStorageRepository): GameFlow {
  const { tn } = audio;

  /** ビート長（現在のループの） */
  function BL(): number { return Difficulty.beatLength(G.loop); }

  /** 2ビート分の持続時間 */
  function twoBeatDuration(): number { return BL() * 2; }

  /** ダメージ処理 */
  function doHurt(): void {
    G.hp--;
    G.noDmg = false;
    G.hurtFlash = HURT_FLASH_DURATION;
    G.shakeT = SHAKE_DURATION;
    audio.S.hit();
    if (G.hp <= 0) {
      G.state = 'over';
      audio.S.over();
      if (G.score > G.hi) { G.hi = G.score; storage.setHighScore(G.hi); }
    }
  }

  /** ビート進行 */
  function doBeat(): boolean {
    G.beatCtr++;
    if (G.beatCtr >= BL()) {
      G.beatCtr = 0;
      G.beatNum++;
      audio.S.tick();
      audio.bgmTick();
      G.beatPulse = BEAT_PULSE_DURATION;
      return true;
    }
    return false;
  }

  /** トランジション開始 */
  function transTo(t: string, fn: (() => void) | undefined, sub?: string): void {
    G.transition = { t: TRANSITION_TOTAL, txt: t, fn, sub: sub || '' }; G.bgmBeat = 0;
    if (tn) tn(200, .15, 'triangle', .03);
  }

  return { BL, twoBeatDuration, doHurt, doBeat, transTo };
}

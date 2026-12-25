import { useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { advanceClock } from '../../application/game-loop/game-clock';
import type { GameClock } from '../../application/game-loop/game-clock';
import { CONFIG } from '../../domain/config';
import { GAME_STATE } from '../../domain/constants';
import type { ClearAnim, DeathState, GameStateValue } from '../../domain/types';
import { audio } from '../../infrastructure/audio/game-audio';

/** カウントダウンの開始の数 */
export const COUNTDOWN_START = 3;

interface ScreenTimersOptions {
  readonly state: GameStateValue;
  readonly clockRef: MutableRefObject<GameClock>;
  readonly setCountdown: (count: number) => void;
  readonly setDeath: Dispatch<SetStateAction<DeathState | undefined>>;
  readonly setClearAnim: (anim: ClearAnim) => void;
  readonly decayShake: () => void;
  readonly startGame: () => void;
  readonly showGameOver: () => void;
}

/** 遊んでいる間以外の、画面ごとの時間の進行（カウントダウン・死亡・クリア・遅れて鳴るメロディ） */
export const useScreenTimers = ({
  state,
  clockRef,
  setCountdown,
  setDeath,
  setClearAnim,
  decayShake,
  startGame,
  showGameOver,
}: ScreenTimersOptions): void => {
  // カウントダウン
  useEffect(() => {
    if (state !== GAME_STATE.COUNTDOWN) return;
    let count = COUNTDOWN_START;
    const iv = window.setInterval(() => {
      count -= 1;
      setCountdown(count);
      if (count <= 0) {
        window.clearInterval(iv);
        audio.play('countdownGo');
        startGame();
        return;
      }
      audio.play('countdown');
    }, CONFIG.animation.countdownInterval);
    return () => window.clearInterval(iv);
  }, [state, setCountdown, startGame]);

  // 死亡アニメーション
  useEffect(() => {
    if (state !== GAME_STATE.DYING) return;
    let frame = 0;
    const iv = window.setInterval(() => {
      // 死亡時ヒットストップ: 衝撃の一瞬を止める（死亡フレーム進行を凍結）
      const advance = advanceClock(clockRef.current);
      clockRef.current = advance.clock;
      if (!advance.shouldStepSim) {
        decayShake();
        return;
      }
      if (frame >= CONFIG.animation.deathFrames) {
        window.clearInterval(iv);
        showGameOver();
      } else {
        frame += 1;
        const nextFrame = frame;
        setDeath(current => current && { ...current, frame: nextFrame });
      }
      decayShake();
    }, CONFIG.animation.deathAnimInterval);
    return () => window.clearInterval(iv);
  }, [state, clockRef, setDeath, decayShake, showGameOver]);

  // ゲームオーバー画面のメロディ（画面を離れたり再挑戦したりしたら鳴らさない）
  useEffect(() => {
    if (state !== GAME_STATE.OVER) return;
    const timer = window.setTimeout(() => {
      audio.playMelody('gameOverScreen');
      audio.playMelody('rankReveal');
    }, CONFIG.animation.gameOverScreenDelay);
    return () => window.clearTimeout(timer);
  }, [state]);

  // クリアアニメーション
  useEffect(() => {
    if (state !== GAME_STATE.CLEAR) return;
    let anim: ClearAnim = { phase: 1, frame: 0 };
    const iv = window.setInterval(() => {
      if (anim.phase === 1 && anim.frame >= CONFIG.animation.clearPhase1Frames) {
        audio.playMelody('rankReveal');
        anim = { phase: 2, frame: 0 };
      } else {
        anim = { ...anim, frame: anim.frame + 1 };
      }
      setClearAnim(anim);
    }, CONFIG.animation.clearAnimInterval);
    return () => window.clearInterval(iv);
  }, [state, setClearAnim]);

  // タイトル BGM
  useEffect(() => {
    if (state !== GAME_STATE.TITLE) return;
    const timer = window.setTimeout(() => audio.playMelody('title'), CONFIG.animation.titleMelodyDelay);
    return () => window.clearTimeout(timer);
  }, [state]);
};

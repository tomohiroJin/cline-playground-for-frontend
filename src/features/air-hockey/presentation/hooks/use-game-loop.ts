/**
 * ゲームループのフック
 *
 * requestAnimationFrame の開始と停止だけを受け持つ。1フレームの中身は game-loop/run-frame.ts にある。
 */
import { useEffect, useRef } from 'react';
import { createGameLoopContext } from '../game-loop/context';
import { createPerfOverlay } from '../game-loop/perf-overlay';
import { runFrame } from '../game-loop/run-frame';
import type { UseGameLoopParams } from '../game-loop/types';

export type { GameLoopCallbacks, GameLoopConfig, GameLoopRefs } from '../game-loop/types';

/**
 * 試合の画面が出ている間、ゲームループを動かす
 *
 * config・refs・callbacks は呼ぶたびに新しいオブジェクトで届く。
 * 丸ごと依存に入れると毎回ループを作り直すため、中の値ごとに依存を並べる。
 */
export function useGameLoop({ screen, showHelp, config, refs, callbacks }: UseGameLoopParams): void {
  const {
    difficulty, field, constants, winScore, getSound, bgmEnabled, gameMode, aiConfig,
    playerMalletColor, cpuMalletColor, playerReaction, cpuReaction, itemPool,
    allyControlType, allyCharacterId, enemyCharacter1Id, enemyCharacter2Id,
    enemy1ControlType, enemy2ControlType, reducedMotion,
  } = config;
  const {
    gameRef, canvasRef, lastInputRef, scoreRef, phaseRef, countdownStartRef, shakeRef, statsRef, matchStartRef,
    keysRef, playerTargetRef, player2KeysRef, multiTouchRef, gamepadToastRef,
  } = refs;
  const { setScores, setWinner, setScreen, setShowHelp } = callbacks;

  // ループを作り直しても、止まったパックの数え直しをしない
  const puckStuckCountersRef = useRef<number[]>([]);

  useEffect(() => {
    if (screen !== 'game') return;

    const loop = createGameLoopContext({
      showHelp,
      config: {
        difficulty, field, constants, winScore, getSound, bgmEnabled, gameMode, aiConfig,
        playerMalletColor, cpuMalletColor, playerReaction, cpuReaction, itemPool,
        allyControlType, allyCharacterId, enemyCharacter1Id, enemyCharacter2Id,
        enemy1ControlType, enemy2ControlType, reducedMotion,
      },
      refs: {
        gameRef, canvasRef, lastInputRef, scoreRef, phaseRef, countdownStartRef, shakeRef, statsRef, matchStartRef,
        keysRef, playerTargetRef, player2KeysRef, multiTouchRef, gamepadToastRef,
      },
      callbacks: { setScores, setWinner, setScreen, setShowHelp },
      puckStuckCounters: puckStuckCountersRef.current,
    });
    if (bgmEnabled && phaseRef.current === 'playing') {
      loop.sound.bgmStart();
    }
    const perf = createPerfOverlay();

    let animationId: number;
    const tick = () => {
      perf?.probe.begin('total');
      const game = gameRef.current;
      const ctx = canvasRef.current?.getContext('2d');
      if (game && ctx) {
        runFrame(ctx, loop, game, perf);
      } else {
        perf?.probe.end('total');
      }
      animationId = requestAnimationFrame(tick);
    };

    animationId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animationId);
      if (loop.resultTimerId !== null) {
        clearTimeout(loop.resultTimerId);
      }
      perf?.probe.detachLongTaskObserver();
    };
  }, [
    screen, showHelp, difficulty, field, constants, winScore, getSound, bgmEnabled, gameMode, aiConfig,
    playerMalletColor, cpuMalletColor, playerReaction, cpuReaction, itemPool,
    allyControlType, allyCharacterId, enemyCharacter1Id, enemyCharacter2Id,
    enemy1ControlType, enemy2ControlType, reducedMotion,
    gameRef, canvasRef, lastInputRef, scoreRef, phaseRef, countdownStartRef, shakeRef, statsRef, matchStartRef,
    keysRef, playerTargetRef, player2KeysRef, multiTouchRef, gamepadToastRef,
    setScores, setWinner, setScreen, setShowHelp,
  ]);
}

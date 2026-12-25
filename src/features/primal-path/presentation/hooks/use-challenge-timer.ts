/**
 * 原始進化録 - PRIMAL PATH - useChallengeTimer フック
 *
 * 制限時間つきチャレンジの残り時間を、画面をまたいで数える。
 */
import { useEffect, useState } from 'react';
import type { GameState } from '../../domain/types/game-state';
import { isRunPhase } from '../../domain/types/phase';
import type { GameAction } from './actions';

/** 経過時間を更新する間隔（ミリ秒） */
const UPDATE_INTERVAL_MS = 250;

/** どのランの経過時間かを timerStart で見分ける */
interface Elapsed {
  timerStart: number | undefined;
  ms: number;
}

/**
 * 残り秒数を返し、0になったら TIME_UP を送る。
 * 戦闘の一時停止中は時間を進めない。制限時間が無いとき・ランの外では undefined を返す。
 */
export function useChallengeTimer(
  state: GameState,
  dispatch: React.Dispatch<GameAction>,
): number | undefined {
  const { phase, battleSpd, run } = state;
  const timerStart = run?.timerStart;
  const timeLimit = run?.timeLimit;
  const [elapsed, setElapsed] = useState<Elapsed>({ timerStart: undefined, ms: 0 });

  const active = timerStart !== undefined && timeLimit !== undefined && isRunPhase(phase);
  const paused = phase === 'battle' && battleSpd === 0;

  useEffect(() => {
    if (!active || paused) return;
    let last = Date.now();
    const addElapsed = () => {
      const now = Date.now();
      const delta = now - last;
      last = now;
      setElapsed(prev => ({
        timerStart,
        ms: (prev.timerStart === timerStart ? prev.ms : 0) + delta,
      }));
    };
    const tid = setInterval(addElapsed, UPDATE_INTERVAL_MS);
    return () => {
      clearInterval(tid);
      addElapsed();
    };
  }, [active, paused, timerStart]);

  const elapsedMs = elapsed.timerStart === timerStart ? elapsed.ms : 0;
  const remaining = active ? Math.max(0, timeLimit - Math.floor(elapsedMs / 1000)) : undefined;

  useEffect(() => {
    if (remaining === 0) dispatch({ type: 'TIME_UP' });
  }, [remaining, dispatch]);

  return remaining;
}

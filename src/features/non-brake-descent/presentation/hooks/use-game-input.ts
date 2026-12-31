import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';
import { GAME_STATE } from '../../domain/constants';
import type { ClearAnim, GameStateValue, TouchKeys } from '../../domain/types';
import { useCheatCode } from './use-cheat-code';

/** 遊んでいる間に使うキー（ページのスクロールなどを止める） */
const PLAY_KEYS: readonly string[] = ['ArrowLeft', 'ArrowRight', 'KeyZ', 'KeyX'];

/** ボタンなど、Space や Enter を自分で使う要素か */
const usesKeyItself = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('button, a, input, select, textarea') !== null;

const NO_TOUCH: Readonly<TouchKeys> = { left: false, right: false, accel: false, jump: false };

interface GameInputOptions {
  readonly state: GameStateValue;
  readonly clearPhase: ClearAnim['phase'];
  readonly startCountdown: () => void;
  readonly retrySameCourse: () => void;
  /** ポーズする・再開する */
  readonly togglePause: () => void;
  readonly goToTitle: () => void;
  readonly onCheat: () => void;
}

/** キーボードと画面のボタンの入力を受け取るフック */
export const useGameInput = ({ state, clearPhase, startCountdown, retrySameCourse, togglePause, goToTitle, onCheat }: GameInputOptions) => {
  const keys = useRef<Record<string, boolean>>({});
  const touchKeys = useRef<TouchKeys>({ ...NO_TOUCH });
  /** 新しくジャンプを押したか。1フレームより短い押し方や、演出で止まっている間の押し方も取りこぼさないように覚える */
  const jumpPressed = useRef(false);
  const handleCheat = useCheatCode('jinjinjin', onCheat);
  /** 結果の画面で、次の操作を受け付けられるか */
  const isResult = state === GAME_STATE.OVER || (state === GAME_STATE.CLEAR && clearPhase === 2);

  const handleTouch = useCallback(
    (key: keyof TouchKeys, value: boolean) =>
      (event: React.TouchEvent<HTMLButtonElement> | React.MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        if (key === 'jump' && value) jumpPressed.current = true;
        touchKeys.current[key] = value;
      },
    []
  );

  /** 前に呼んでから新しくジャンプを押したかを取り出し、忘れる */
  const takeJumpPress = useCallback((): boolean => {
    const pressed = jumpPressed.current;
    jumpPressed.current = false;
    return pressed;
  }, []);

  const handleTap = useCallback(() => {
    if (state === GAME_STATE.TITLE || isResult) startCountdown();
  }, [state, isResult, startCountdown]);

  // カウントダウン中やポーズ中に押したジャンプで、始まった途端に跳ばないようにする
  useEffect(() => {
    jumpPressed.current = false;
  }, [state]);

  // 転ぶなどして画面のボタンが消えると、離した知らせが届かない。次のゲームへ持ち越さないように離す
  useEffect(() => {
    if (state !== GAME_STATE.COUNTDOWN && state !== GAME_STATE.PLAY) touchKeys.current = { ...NO_TOUCH };
  }, [state]);

  useEffect(() => {
    const isRunning =
      state === GAME_STATE.COUNTDOWN || state === GAME_STATE.PLAY || state === GAME_STATE.DYING;
    const down = (event: KeyboardEvent) => {
      // ボタンなどにフォーカスがあるときの Space は、その要素に任せる（二重の開始も防ぐ）
      if (event.code === 'Space' && usesKeyItself(event.target)) return;
      if (event.code === 'KeyX' && !event.repeat && !keys.current.KeyX) jumpPressed.current = true;
      keys.current[event.code] = true;
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      if (isResult) {
        if (event.code === 'Space') startCountdown();
        else if (event.code === 'KeyR' && !hasModifier) retrySameCourse();
        else if (event.code === 'Escape' || event.code === 'KeyT') goToTitle();
      } else if (state === GAME_STATE.PLAY || state === GAME_STATE.PAUSED) {
        // 押し続けたときの繰り返しで、ポーズと再開が入れ替わり続けないようにする
        if (event.repeat || hasModifier) return;
        if (event.code === 'KeyP' || event.code === 'Escape') togglePause();
        else if (event.code === 'KeyT' && state === GAME_STATE.PAUSED) goToTitle();
      } else if (state === GAME_STATE.TITLE) {
        if (event.code === 'Space') startCountdown();
        handleCheat(event.key);
      }
      // 止めるのはゲームが使うキーだけ。Tab・F5 や Ctrl などとの組み合わせはブラウザに任せる
      const isGameKey = event.code === 'Space' || (isRunning && PLAY_KEYS.includes(event.code));
      if (isGameKey && !hasModifier) event.preventDefault();
    };
    const up = (event: KeyboardEvent) => {
      keys.current[event.code] = false;
    };
    // 窓の選択が外れると keyup が届かないので、全て離した扱いにする
    const releaseKeys = () => {
      keys.current = {};
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', releaseKeys);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', releaseKeys);
    };
  }, [state, isResult, startCountdown, retrySameCourse, togglePause, goToTitle, handleCheat]);

  return { keys, touchKeys, takeJumpPress, handleTouch, handleTap };
};

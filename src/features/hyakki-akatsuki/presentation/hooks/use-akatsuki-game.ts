/**
 * 1手の解決（domain）を画面の状態につなぐ。キーボード（矢印キーと WASD）の入力もここで受ける。
 */
import { useCallback, useEffect, useReducer } from 'react';
import type { HourBoard } from '../../domain/boar-hour';
import type { Direction } from '../../domain/position';
import { createInitialState, resolveTurn } from '../../domain/turn';
import type { GameState, PlayerAction } from '../../domain/turn';

const KEY_DIRECTIONS: Readonly<Record<string, Direction>> = {
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

const hasModifier = (event: KeyboardEvent): boolean => event.ctrlKey || event.metaKey || event.altKey;

const directionOfKey = (event: KeyboardEvent): Direction | undefined =>
  hasModifier(event) ? undefined : KEY_DIRECTIONS[event.key.toLowerCase()];

export type AkatsukiGame = {
  readonly state: GameState;
  readonly act: (action: PlayerAction) => void;
};

export const useAkatsukiGame = (board: HourBoard): AkatsukiGame => {
  // 解決できない手（入れないマス、終了後）は、状態を変えずに捨てる
  const [state, act] = useReducer((current: GameState, action: PlayerAction): GameState => {
    const result = resolveTurn(board, current, action);
    return result.ok ? result.value : current;
  }, board, createInitialState);

  const handleKeyDown = useCallback((event: KeyboardEvent): void => {
    const direction = directionOfKey(event);
    if (direction === undefined) return;
    // 矢印キーで画面がスクロールしないようにする
    event.preventDefault();
    act({ kind: 'move', direction });
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return { state, act };
};

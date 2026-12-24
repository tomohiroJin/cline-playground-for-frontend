/**
 * キーボード入力を処理し、プレイヤーのマレット位置を更新するフック
 */
import { useEffect, useRef, RefObject } from 'react';
import { GameState } from '../../domain/types';
import { CONSTANTS } from '../../domain/constants';
import {
  createKeyboardState,
  updateKeyboardState,
  updateKeyboardStateForPlayer,
  calculateKeyboardMovement,
  KeyboardState,
} from '../../domain/keyboard';

export function useKeyboardInput(
  gameRef: RefObject<GameState | null>,
  lastInputRef: React.MutableRefObject<number>,
  screen: string,
  showHelp: boolean,
  setShowHelp: (v: boolean) => void,
  isMultiPlayerMode = false
) {
  const keysRef = useRef<KeyboardState>(createKeyboardState());

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'game') return;
      // ポーズ・ヘルプ系のキーは既存ハンドラに任せる
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') return;

      if (showHelp) {
        setShowHelp(false);
        return;
      }

      // 2v2 時は P1 用キーマップ（矢印のみ）、それ以外は全キー
      const updated = isMultiPlayerMode
        ? updateKeyboardStateForPlayer(keysRef.current, e.key, true, 'player1')
        : updateKeyboardState(keysRef.current, e.key, true);
      if (updated !== keysRef.current) {
        keysRef.current = updated;
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const updated = isMultiPlayerMode
        ? updateKeyboardStateForPlayer(keysRef.current, e.key, false, 'player1')
        : updateKeyboardState(keysRef.current, e.key, false);
      if (updated !== keysRef.current) {
        keysRef.current = updated;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [screen, showHelp, setShowHelp, isMultiPlayerMode]);

  // 画面遷移時にキー状態をリセット
  useEffect(() => {
    if (screen !== 'game') {
      keysRef.current = createKeyboardState();
    }
  }, [screen]);

  return keysRef;
}

/**
 * ゲームループ内で呼び出してキーボード移動を適用する
 */
export function applyKeyboardMovement(
  game: GameState,
  keysRef: React.MutableRefObject<KeyboardState>,
  lastInputRef: React.MutableRefObject<number>
): void {
  const keys = keysRef.current;
  const hasInput = keys.up || keys.down || keys.left || keys.right;
  if (!hasInput) return;

  lastInputRef.current = Date.now();

  const result = calculateKeyboardMovement(
    keys,
    { x: game.player.x, y: game.player.y },
    CONSTANTS
  );

  game.player.vx = result.vx;
  game.player.vy = result.vy;
  game.player.x = result.x;
  game.player.y = result.y;
}

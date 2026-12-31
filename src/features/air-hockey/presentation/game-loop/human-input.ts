/**
 * 人の操作（マウス・タッチ・キーボード・ゲームパッド）をマレットに反映する
 */
import { clamp } from '../../../../shared/utils/math-utils';
import { getPlayerZone, type GameConstants } from '../../domain/constants';
import { moveMalletTo } from '../../domain/entities';
import { calculateKeyboardMovement, KEYBOARD_MOVE_SPEED } from '../../domain/keyboard';
import type { GameState, Mallet } from '../../domain/types';
import { applyNonLinearCurve, GAMEPAD_MOVE_SPEED, readGamepad } from '../../infrastructure/device/gamepad';
import { applyKeyboardMovement } from '../hooks/use-keyboard-input';
import type { GameLoopContext } from './context';

/** 前のフレームの速さを消す（入力が無いフレームでは、止まったマレットとして当たる） */
const stopMallet = (mallet: Mallet): void => {
  mallet.vx = 0;
  mallet.vy = 0;
};

/** 1P のマウス・タッチと矢印キー（2v2 でもマウスで動かせる。マルチタッチの間は applyMultiTouch が動かす） */
export const applyPlayerInput = ({ refs }: GameLoopContext, game: GameState): void => {
  const { playerTargetRef, keysRef, lastInputRef, multiTouchRef } = refs;
  stopMallet(game.player);
  if (playerTargetRef?.current) {
    // 同じ指の位置へ2回動かすと、2回目の移動量が0になって振った速さが消える
    if (!multiTouchRef?.current?.player1Position) {
      moveMalletTo(game.player, playerTargetRef.current.x, playerTargetRef.current.y);
    }
    playerTargetRef.current = null;
  }
  if (keysRef) {
    applyKeyboardMovement(game, keysRef, lastInputRef);
  }
};

/** マルチタッチの2人分を反映する（partner は 2P が動かすマレット。無ければ 1P だけ） */
export const applyMultiTouch = ({ refs }: GameLoopContext, game: GameState, partner: Mallet | undefined): void => {
  const touch = refs.multiTouchRef?.current;
  if (partner) stopMallet(partner);
  if (!touch) return;
  if (touch.player1Position) {
    moveMalletTo(game.player, touch.player1Position.x, touch.player1Position.y);
    refs.lastInputRef.current = Date.now();
  }
  if (touch.player2Position && partner) {
    moveMalletTo(partner, touch.player2Position.x, touch.player2Position.y);
  }
};

/** 2人対戦: WASD で上半分のマレットを動かす */
export const applyOpponentKeys = ({ refs, consts }: GameLoopContext, game: GameState): void => {
  const keys = refs.player2KeysRef?.current;
  if (!keys || !(keys.up || keys.down || keys.left || keys.right)) return;
  const target = calculateKeyboardMovement(keys, { x: game.cpu.x, y: game.cpu.y }, consts, 'player2');
  moveMalletTo(game.cpu, target.x, target.y);
};

/** 2v2: WASD で味方のマレットを動かす */
export const applyAllyKeys = ({ refs, consts }: GameLoopContext, ally: Mallet): void => {
  const keys = refs.player2KeysRef?.current;
  if (!keys || !(keys.up || keys.down || keys.left || keys.right)) return;
  const zone = getPlayerZone('player2', consts);
  let dx = 0;
  let dy = 0;
  if (keys.left) dx -= KEYBOARD_MOVE_SPEED;
  if (keys.right) dx += KEYBOARD_MOVE_SPEED;
  if (keys.up) dy -= KEYBOARD_MOVE_SPEED;
  if (keys.down) dy += KEYBOARD_MOVE_SPEED;
  moveMalletTo(ally, clamp(ally.x + dx, zone.minX, zone.maxX), clamp(ally.y + dy, zone.minY, zone.maxY));
};

/** 2v2: ゲームパッドで敵側のマレットを動かす */
export const applyGamepad = (
  mallet: Mallet,
  gamepadIndex: number,
  playerSlot: 'player3' | 'player4',
  consts: GameConstants
): void => {
  stopMallet(mallet);
  const gamepad = readGamepad(gamepadIndex);
  if (!gamepad) return;
  const zone = getPlayerZone(playerSlot, consts);
  const dx = applyNonLinearCurve(gamepad.axisX) * GAMEPAD_MOVE_SPEED;
  const dy = applyNonLinearCurve(gamepad.axisY) * GAMEPAD_MOVE_SPEED;
  moveMalletTo(mallet, clamp(mallet.x + dx, zone.minX, zone.maxX), clamp(mallet.y + dy, zone.minY, zone.maxY));
};

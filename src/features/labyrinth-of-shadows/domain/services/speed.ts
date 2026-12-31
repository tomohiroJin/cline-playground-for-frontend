/**
 * 敵の速度の上限と、加速チャージのドメインロジック
 * ストックした加速を任意タイミングで発動する（追われた瞬間に切る切り札）
 */
import type { GameState } from '../types';
import { GAME_BALANCE } from '../constants';

/** 敵速度をプレイヤー速度の MAX_SPEED_RATIO 倍でキャップする（逃走成立の保証） */
export const capEnemySpeed = (eSpeed: number): number =>
  Math.min(eSpeed, GAME_BALANCE.player.MOVE_SPEED * GAME_BALANCE.enemy.MAX_SPEED_RATIO);

/** 鍵が鳴っている間だけ、影が持ち主を追う速さ。この間に限り、上の上限を超える */
export const keyNoiseSpeed = GAME_BALANCE.player.MOVE_SPEED * GAME_BALANCE.keyCall.NOISE_SPEED_RATIO;

/** 加速チャージを使う。所持なし・隠れ中・加速効果中は発動できない */
export const tryUseSpeedCharge = (g: GameState): boolean => {
  if (g.speedCharges <= 0 || g.hiding || g.speedBoost > 0) return false;
  g.speedCharges--;
  g.speedBoost = GAME_BALANCE.timing.SPEED_BOOST_DURATION;
  return true;
};

/**
 * 敵の速度の上限のドメインロジック
 */
import { GAME_BALANCE } from '../constants';

/** 敵速度をプレイヤー速度の MAX_SPEED_RATIO 倍でキャップする（逃走成立の保証） */
export const capEnemySpeed = (eSpeed: number): number =>
  Math.min(eSpeed, GAME_BALANCE.player.MOVE_SPEED * GAME_BALANCE.enemy.MAX_SPEED_RATIO);

/** 鍵が鳴っている間だけ、影が持ち主を追う速さ。この間に限り、上の上限を超える */
export const keyNoiseSpeed = GAME_BALANCE.player.MOVE_SPEED * GAME_BALANCE.keyCall.NOISE_SPEED_RATIO;

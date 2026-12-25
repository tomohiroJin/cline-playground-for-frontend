/**
 * KEYS & ARMS — 画面トランジションの状態前進
 *
 * 残りカウントを進め、中点で登録コールバック（次ステージ init 等）を実行する。
 * 注: 本番では描画関数 drawTrans（render 経由・約60Hz）から呼ばれる。
 *     呼び出しタイミングは変更しないため、ここでは状態前進のみを担う。
 * 要点を出すときは、幕が閉じきる中点の直前で待つ。待ち時間（hold）は更新側（game-tick）が減らす。
 */
import type { GameState } from './types/game-state';
import { TRANSITION_MID } from './constants';

/** 要点を読ませるために止まっているか */
export function isHolding(game: GameState): boolean {
  return game.transition.hold > 0 && game.transition.t === TRANSITION_MID + 1;
}

/** トランジションの状態を1ステップ進める */
export function advanceTransition(game: GameState): void {
  if (isHolding(game)) return;
  game.transition.t--;
  if (game.transition.t === TRANSITION_MID && game.transition.fn) game.transition.fn();
}

/**
 * 判定用の集計（.docs/hyakki-20261225-01/design.md「6. 面白さの検証」）。
 * ある手番で選べる5つの手のうち、安全な手と、見覚えできる手の数を数える。
 * 御札は勘定に入れない（歌いながらの手は数えず、襟の守りが身代わりになる手は安全に数えない）。
 */
import type { HourBoard } from './hour-board';
import { resolveTurn } from './turn';
import type { GameState, PlayerAction } from './turn';

export const ALL_ACTIONS: ReadonlyArray<PlayerAction> = [
  { kind: 'move', direction: 'up' },
  { kind: 'move', direction: 'down' },
  { kind: 'move', direction: 'left' },
  { kind: 'move', direction: 'right' },
  { kind: 'wait' },
];

export type ChoiceCounts = {
  /** 見つからない手の数（見覚えできる手を含む。襟の守りで助かる手は含めない） */
  readonly safeMoves: number;
  /** 見つからず、見覚えもできる手の数 */
  readonly memorizeMoves: number;
};

export const countChoices = (board: HourBoard, state: GameState): ChoiceCounts => {
  const outcomes = ALL_ACTIONS.map((action) => resolveTurn(board, state, action)).flatMap((result) =>
    result.ok && result.value.status !== 'caught' && !result.value.guarded ? [result.value] : []
  );
  return {
    safeMoves: outcomes.length,
    memorizeMoves: outcomes.filter((outcome) => outcome.alerted.length > 0).length,
  };
};

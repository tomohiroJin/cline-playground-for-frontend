/**
 * 判定用のプレイログ（.docs/hyakki-20261225-01/design.md「6. 面白さの検証」）。
 * 手番ごとの「安全な手の数」「見覚えできる手の数」を残し、
 * 「見覚えできる手と安全な手が分かれていた」手番の割合を出す。
 */
import type { HourBoard } from '../domain/hour-board';
import { countChoices } from '../domain/choices';
import type { Direction } from '../domain/position';
import type { HourId } from '../domain/rules';
import type { GameState, GameStatus, PlayerAction } from '../domain/turn';
import type { YokaiId } from '../domain/yokai';

export type TurnLog = {
  /** どの刻の手番か。四刻になる前の記録には無い */
  readonly hour?: HourId;
  /** その刻の何手目か（1から） */
  readonly step: number;
  readonly action: Direction | 'wait';
  /** この手を打つ前に選べた、見つからない手の数（見覚えできる手を含む） */
  readonly safeMoves: number;
  /** この手を打つ前に選べた、見覚えできる手の数 */
  readonly memorizeMoves: number;
  /** この手で見覚えた妖怪 */
  readonly sighted: ReadonlyArray<YokaiId>;
  /** 酔ったふりの歌を歌いながら打った手なら true（そうでなければ項目ごと無い） */
  readonly song?: true;
  /** 襟の守りが身代わりになった手なら true（そうでなければ項目ごと無い） */
  readonly guarded?: true;
};

export type PlayLog = {
  readonly id: string;
  /** 遊んだ盤面の番号（シード）。固定の盤面だった頃の記録には無い */
  readonly seed?: number;
  readonly status: GameStatus;
  readonly score: number;
  readonly turns: ReadonlyArray<TurnLog>;
  /** 途中の刻からやり直した回なら、その刻（そうでなければ項目ごと無い）。turns は、やり直したあとの手番だけ */
  readonly retriedFrom?: HourId;
};

/** ログの置き場所（保存先は infrastructure が決める） */
export type PlayLogRepository = {
  readonly load: () => ReadonlyArray<PlayLog>;
  readonly save: (logs: ReadonlyArray<PlayLog>) => void;
};

export type PlayLogSummary = {
  readonly plays: number;
  readonly turns: number;
  /** 見覚えできる手と、見覚えにならない安全な手の両方があった手番の数 */
  readonly splitTurns: number;
  readonly splitRate: number;
};

/** 残しておく回数の上限 */
export const MAX_PLAY_LOGS = 30;

export const recordTurn = (board: HourBoard, before: GameState, action: PlayerAction, after: GameState): TurnLog => ({
  hour: board.hour,
  step: after.step,
  action: action.kind === 'move' ? action.direction : 'wait',
  ...countChoices(board, before),
  sighted: after.alerted,
  ...(action.song === true ? { song: true as const } : {}),
  ...(after.guarded ? { guarded: true as const } : {}),
});

export const upsertPlayLog = (logs: ReadonlyArray<PlayLog>, play: PlayLog): ReadonlyArray<PlayLog> =>
  (logs.some((log) => log.id === play.id)
    ? logs.map((log) => (log.id === play.id ? play : log))
    : [...logs, play]
  ).slice(-MAX_PLAY_LOGS);

const isSplitTurn = (turn: TurnLog): boolean => turn.memorizeMoves > 0 && turn.safeMoves > turn.memorizeMoves;

export const summarizePlayLogs = (logs: ReadonlyArray<PlayLog>): PlayLogSummary => {
  const turns = logs.flatMap((log) => log.turns);
  const splitTurns = turns.filter(isSplitTurn).length;
  return {
    plays: logs.length,
    turns: turns.length,
    splitTurns,
    splitRate: turns.length === 0 ? 0 : splitTurns / turns.length,
  };
};

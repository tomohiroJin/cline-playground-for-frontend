/**
 * 1回のプレイ。ゲームの状態と、判定用の手番の記録をいっしょに進める。
 */
import type { HourBoard } from '../domain/hour-board';
import { createInitialState, resolveTurn } from '../domain/turn';
import type { GameState, PlayerAction } from '../domain/turn';
import { recordTurn } from './play-log';
import type { PlayLog, TurnLog } from './play-log';

export type Session = {
  readonly playId: string;
  /** 遊んでいる盤面の番号（シード） */
  readonly seed: number;
  readonly game: GameState;
  readonly turns: ReadonlyArray<TurnLog>;
};

export const startSession = (board: HourBoard, playId: string, seed: number): Session => ({
  playId,
  seed,
  game: createInitialState(board),
  turns: [],
});

/** 解決できない手（入れないマス、終了後）は、何も変えずに元の session を返す */
export const advanceSession = (board: HourBoard, session: Session, action: PlayerAction): Session => {
  const result = resolveTurn(board, session.game, action);
  return result.ok
    ? {
        ...session,
        game: result.value,
        turns: [...session.turns, recordTurn(board, session.game, action, result.value)],
      }
    : session;
};

export const toPlayLog = (session: Session): PlayLog => ({
  id: session.playId,
  seed: session.seed,
  status: session.game.status,
  score: session.game.score,
  turns: session.turns,
});

/**
 * 1回のプレイ（四刻の通し）。ゲームの状態と、判定用の手番の記録をいっしょに進める。
 * 刻を生き延びたら、得点・見覚えた種・御札を持ち越して、次の刻の盤面へ移る。
 */
import type { HourBoard } from '../domain/hour-board';
import { hourScoreOf } from '../domain/hour-scores';
import type { HourScore } from '../domain/hour-scores';
import type { Position } from '../domain/position';
import type { ScoreGain } from '../domain/score';
import { createInitialState, finderOf, foundCellsOf, gainsOf, resolveTurn } from '../domain/turn';
import type { GameState, PlayerAction } from '../domain/turn';
import type { YokaiId } from '../domain/yokai';
import { recordTurn } from './play-log';
import type { PlayLog, TurnLog } from './play-log';

export type Session = {
  readonly playId: string;
  /** 遊んでいる盤面の番号（シード） */
  readonly seed: number;
  /** いまの刻（0 から）と、刻の数 */
  readonly hourIndex: number;
  readonly hourCount: number;
  /** いまの刻の状態（得点・見覚えた種・御札は、前の刻から持ち越したもの） */
  readonly game: GameState;
  readonly turns: ReadonlyArray<TurnLog>;
  /** 直前の手で、今夜はじめて見覚えた妖怪（図鑑文を出す） */
  readonly newlyMemorized: ReadonlyArray<YokaiId>;
  /** 見つかって終わったとき、見つけた妖怪 */
  readonly caughtBy: YokaiId | undefined;
  /** 見つかって終わったとき、見つけた妖怪の危険マス（自分のいるマスを含む） */
  readonly caughtCells: ReadonlyArray<Position>;
  /** 直前の手で増えた得点の理由（次の手で入れ替わる） */
  readonly gains: ReadonlyArray<ScoreGain>;
  /** 生き延びて、次へ進んだ刻の成績 */
  readonly pastHours: ReadonlyArray<HourScore>;
};

/**
 * 夜の通しで見た状況。
 * hour-cleared: 刻を生き延びて、次の刻へ進める。survived: 最後の刻を生き延びた（夜明け）。
 */
export type NightStatus = 'playing' | 'hour-cleared' | 'survived' | 'caught';

export const startSession = (boards: ReadonlyArray<HourBoard>, playId: string, seed: number): Session => ({
  playId,
  seed,
  hourIndex: 0,
  hourCount: boards.length,
  game: createInitialState(boards[0]),
  turns: [],
  newlyMemorized: [],
  caughtBy: undefined,
  caughtCells: [],
  gains: [],
  pastHours: [],
});

export const nightStatusOf = (session: Session): NightStatus =>
  session.game.status !== 'survived'
    ? session.game.status
    : session.hourIndex + 1 < session.hourCount
      ? 'hour-cleared'
      : 'survived';

/** 解決できない手（入れないマス、終了後）は、何も変えずに元の session を返す */
export const advanceSession = (boards: ReadonlyArray<HourBoard>, session: Session, action: PlayerAction): Session => {
  const board = boards[session.hourIndex];
  const result = resolveTurn(board, session.game, action);
  return result.ok
    ? {
        ...session,
        game: result.value,
        turns: [...session.turns, recordTurn(board, session.game, action, result.value)],
        newlyMemorized: result.value.memorized.slice(session.game.memorized.length),
        caughtBy: finderOf(board, session.game, result.value),
        caughtCells: foundCellsOf(board, session.game, result.value),
        gains: gainsOf(board, session.game, result.value),
      }
    : session;
};

/** 始めた刻ごとの成績（いまの刻まで）。得点の合計は、いまの得点に等しい */
export const hourScoresOf = (boards: ReadonlyArray<HourBoard>, session: Session): ReadonlyArray<HourScore> => [
  ...session.pastHours,
  hourScoreOf(boards[session.hourIndex].hour, session.pastHours, session.game),
];

/** 刻を生き延びたあと、次の刻へ移る。移れないとき（遊んでいる途中、見つかったあと、夜明けのあと）は元の session を返す */
export const enterNextHour = (boards: ReadonlyArray<HourBoard>, session: Session): Session => {
  if (nightStatusOf(session) !== 'hour-cleared') return session;
  const hourIndex = session.hourIndex + 1;
  const { score, memorized, charms } = session.game;
  return {
    ...session,
    hourIndex,
    game: createInitialState(boards[hourIndex], charms, { score, memorized }),
    newlyMemorized: [],
    gains: [],
    pastHours: hourScoresOf(boards, session),
  };
};

export const toPlayLog = (session: Session): PlayLog => {
  const status = nightStatusOf(session);
  return {
    id: session.playId,
    seed: session.seed,
    // 刻の変わり目は、まだ遊んでいる途中として残す
    status: status === 'hour-cleared' ? 'playing' : status,
    score: session.game.score,
    turns: session.turns,
  };
};

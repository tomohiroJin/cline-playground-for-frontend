/**
 * 1回のプレイ（四刻の通し）。ゲームの状態と、判定用の手番の記録をいっしょに進める。
 * 刻を生き延びたら、得点・見覚えた種・御札を持ち越して、次の刻の盤面へ移る。
 * 見つかって終わったら、その刻の始めの状態からやり直せる。やり直した夜は、暦と最高点に残さない（record.ts、daily.ts）。
 */
import type { HourBoard } from '../domain/hour-board';
import { hourScoreOf } from '../domain/hour-scores';
import type { HourScore } from '../domain/hour-scores';
import { isSamePosition } from '../domain/position';
import type { Position } from '../domain/position';
import type { HourId } from '../domain/rules';
import type { ScoreGain } from '../domain/score';
import { createInitialState, finderOf, foundCellsOf, gainsOf, nextDangerCellsOf, resolveTurn } from '../domain/turn';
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
  /** いまの刻の始めの状態。「この刻からもう一度」で戻る先 */
  readonly hourStart: GameState;
  /** この夜を、途中の刻からやり直していれば、（いちばん新しく）やり直した刻。亥の刻から通していれば undefined */
  readonly retriedFrom: HourId | undefined;
  readonly turns: ReadonlyArray<TurnLog>;
  /**
   * この夜に打った手の列（途中の夜を残すため。night-save.ts）。1字が1手で、u・d・l・r は上下左右、w は待機、大文字は歌いながら。
   * 次の刻へ進んだところに「>」、見つかった刻からやり直したところに「!」が入る。turns と違い、やり直しても消えない
   */
  readonly inputs: string;
  /** 直前の手を打つ前の状態（駒を滑らせる元の位置と、危険のすぐ隣だったかを見るため）。刻の始めでは undefined */
  readonly before: GameState | undefined;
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

/** 手の列（inputs）の中の、次の刻へ進んだ印と、見つかった刻からやり直した印 */
export const NEXT_HOUR_INPUT = '>';
export const RETRY_INPUT = '!';

const inputOf = (action: PlayerAction): string => {
  const key = action.kind === 'move' ? action.direction[0] : 'w';
  return action.song === true ? key.toUpperCase() : key;
};

/** 新しい刻の、最初の状態。戻る先（hourStart）も同じ状態にそろえる */
const beginHour = (game: GameState): Pick<Session, 'game' | 'hourStart' | 'before' | 'newlyMemorized' | 'caughtBy' | 'caughtCells' | 'gains'> => ({
  game,
  hourStart: game,
  before: undefined,
  newlyMemorized: [],
  caughtBy: undefined,
  caughtCells: [],
  gains: [],
});

export const startSession = (boards: ReadonlyArray<HourBoard>, playId: string, seed: number): Session => ({
  playId,
  seed,
  hourIndex: 0,
  hourCount: boards.length,
  ...beginHour(createInitialState(boards[0])),
  retriedFrom: undefined,
  turns: [],
  inputs: '',
  pastHours: [],
});

/** 途中の刻からやり直した夜か。やり直した夜は、暦と最高点に残さない */
export const isRetried = (session: Session): boolean => session.retriedFrom !== undefined;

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
        before: session.game,
        turns: [...session.turns, recordTurn(board, session.game, action, result.value)],
        inputs: `${session.inputs}${inputOf(action)}`,
        newlyMemorized: result.value.memorized.slice(session.game.memorized.length),
        caughtBy: finderOf(board, session.game, result.value),
        caughtCells: foundCellsOf(board, session.game, result.value),
        gains: gainsOf(board, session.game, result.value),
      }
    : session;
};

/** 直前の手を歌いながら打ったとき、歌がなければ危険だったところを抜けたか（danger）、危険のないところだったか（calm） */
export type SongPassage = 'danger' | 'calm';

/** 直前の手が歌いながらの手でなければ undefined（刻の始めも） */
export const songPassageOf = (boards: ReadonlyArray<HourBoard>, { before, game, hourIndex, turns }: Session): SongPassage | undefined => {
  if (before === undefined || turns[turns.length - 1]?.song !== true) return undefined;
  return nextDangerCellsOf(boards[hourIndex], before).some((cell) => isSamePosition(cell, game.player)) ? 'danger' : 'calm';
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
    ...beginHour(createInitialState(boards[hourIndex], charms, { score, memorized })),
    inputs: `${session.inputs}${NEXT_HOUR_INPUT}`,
    pastHours: hourScoresOf(boards, session),
  };
};

/**
 * 見つかった刻の始めへ戻る（得点・御札・見覚え・過ぎた刻の成績は、その刻の始めのまま）。
 * 記録に残らない夜になり、亥の刻から始め直す（startSession）まで、そのまま変わらない。
 * 見つかって終わっていなければ、元の session を返す。playId は、ログの中で別の回として見分けるための新しい id。
 */
export const retryHour = (boards: ReadonlyArray<HourBoard>, session: Session, playId: string): Session =>
  nightStatusOf(session) === 'caught'
    ? {
        ...session,
        ...beginHour(session.hourStart),
        playId,
        turns: [],
        inputs: `${session.inputs}${RETRY_INPUT}`,
        retriedFrom: boards[session.hourIndex].hour,
      }
    : session;

export const toPlayLog = (session: Session): PlayLog => {
  const status = nightStatusOf(session);
  return {
    id: session.playId,
    seed: session.seed,
    // 刻の変わり目は、まだ遊んでいる途中として残す
    status: status === 'hour-cleared' ? 'playing' : status,
    score: session.game.score,
    turns: session.turns,
    ...(session.retriedFrom === undefined ? {} : { retriedFrom: session.retriedFrom }),
  };
};

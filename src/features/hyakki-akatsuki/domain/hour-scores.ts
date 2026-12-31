/**
 * 刻ごとの成績。自分の一夜と、最善の手順を、同じ物差しで並べるために使う。
 * 最善の手順は探索（solver.ts）が返したものを1手の解決で打ち直すだけで、新しい探索はしない。
 */
import type { HourBoard } from './hour-board';
import type { HourId } from './rules';
import { createInitialState, resolveTurn } from './turn';
import type { GameState, PlayerAction } from './turn';

export type HourScore = {
  readonly hour: HourId;
  /** その刻のうちに増えた得点（最後の刻は、夜明けの点を含む） */
  readonly score: number;
  /** その刻のうちに、今夜はじめて見覚えた種の数 */
  readonly memorized: number;
};

/** 今夜の最善点と、その手順の刻ごとの成績 */
export type BestNight = {
  readonly score: number;
  readonly hours: ReadonlyArray<HourScore>;
};

type NightState = Pick<GameState, 'score' | 'memorized'>;

const sumOf = (hours: ReadonlyArray<HourScore>, key: 'score' | 'memorized'): number =>
  hours.reduce((total, hour) => total + hour[key], 0);

/** 夜の通しの得点・見覚えの数から、前の刻までのぶんを引いて、1つの刻の成績にする */
export const hourScoreOf = (hour: HourId, pastHours: ReadonlyArray<HourScore>, state: NightState): HourScore => ({
  hour,
  score: state.score - sumOf(pastHours, 'score'),
  memorized: state.memorized.length - sumOf(pastHours, 'memorized'),
});

/** 成績の見覚えの数の合計 */
export const countMemorized = (hours: ReadonlyArray<HourScore>): number => sumOf(hours, 'memorized');

const playRoute = (board: HourBoard, route: ReadonlyArray<PlayerAction>, previous: GameState | undefined): GameState =>
  route.reduce(
    (state, action) => {
      const result = resolveTurn(board, state, action);
      return result.ok ? result.value : state;
    },
    previous ? createInitialState(board, previous.charms, previous) : createInitialState(board)
  );

/** 四刻を通した手順（刻ごと）を打ち直して、刻ごとの成績を求める */
export const replayHourScores = (
  boards: ReadonlyArray<HourBoard>,
  routes: ReadonlyArray<ReadonlyArray<PlayerAction>>
): ReadonlyArray<HourScore> =>
  boards.reduce<{ readonly hours: ReadonlyArray<HourScore>; readonly last: GameState | undefined }>(
    ({ hours, last }, board, index) => {
      const state = playRoute(board, routes[index] ?? [], last);
      return { hours: [...hours, hourScoreOf(board.hour, hours, state)], last: state };
    },
    { hours: [], last: undefined }
  ).hours;

/**
 * 最善の手順との差がいちばん大きい刻。始めた刻（mine にある刻）だけを比べる。同じ差なら、早い刻。
 * どの刻も最善に届いているか、合計が最善点に届いていれば undefined
 * （最善の手順は1つとは限らず、合計が同じなら、刻ごとの差は点の配分の違いでしかない）。
 */
export const findWidestGap = (mine: ReadonlyArray<HourScore>, best: ReadonlyArray<HourScore>): HourId | undefined => {
  if (sumOf(mine, 'score') >= sumOf(best, 'score')) return undefined;
  return mine.reduce<{ readonly hour: HourId | undefined; readonly gap: number }>(
    (widest, { hour, score }, index) => {
      const gap = (best[index]?.score ?? 0) - score;
      return gap > widest.gap ? { hour, gap } : widest;
    },
    { hour: undefined, gap: 0 }
  ).hour;
};

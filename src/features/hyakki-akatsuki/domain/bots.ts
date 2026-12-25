/**
 * 採用条件を確かめるためのボット（.docs/hyakki-20261225-01/design.md「生成と可解性の判定」）。
 * どれも乱数を使わず、同じ盤面なら同じ手を打つ。同点のときは ALL_ACTIONS の順で先のものを選ぶ。
 */
import type { HourBoard } from './boar-hour';
import { ALL_ACTIONS } from './choices';
import { memberPositionAt } from './danger';
import type { Position } from './position';
import { createInitialState, resolveTurn } from './turn';
import type { GameState, PlayerAction } from './turn';

/** いまの状態から、次に打つ手を決める */
export type Bot = (board: HourBoard, state: GameState) => PlayerAction;

export type BotRun = {
  readonly route: ReadonlyArray<PlayerAction>;
  readonly final: GameState;
};

type Outcome = {
  readonly action: PlayerAction;
  readonly state: GameState;
};

const WAIT: PlayerAction = { kind: 'wait' };

// 打てる手（入れないマスへの移動を除く）と、その結果
const outcomesOf = (board: HourBoard, state: GameState): ReadonlyArray<Outcome> =>
  ALL_ACTIONS.flatMap((action) => {
    const result = resolveTurn(board, state, action);
    return result.ok ? [{ action, state: result.value }] : [];
  });

const isAlive = (outcome: Outcome): boolean => outcome.state.status !== 'caught';

const distance = (a: Position, b: Position): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// 盤面にいるいちばん近い妖怪までの距離。誰もいなければ Infinity
const nearestYokaiDistance = (board: HourBoard, state: GameState): number =>
  Math.min(
    Infinity,
    ...board.members.flatMap((member) => {
      const position = memberPositionAt(board, member, state.step);
      return position === undefined ? [] : [distance(position, state.player)];
    })
  );

// rank がいちばん大きいものを選ぶ。同点なら先のもの
const pickBest = (outcomes: ReadonlyArray<Outcome>, rank: (outcome: Outcome) => number): Outcome | undefined =>
  outcomes.reduce<Outcome | undefined>(
    (best, outcome) => (best === undefined || rank(outcome) > rank(best) ? outcome : best),
    undefined
  );

// 有限の距離だけを比べられるようにする（妖怪がいないときは 0 とみなす）
const finiteDistance = (board: HourBoard, state: GameState): number => {
  const nearest = nearestYokaiDistance(board, state);
  return Number.isFinite(nearest) ? nearest : 0;
};

/**
 * 慎重なボット: 妖怪の隣に寄らない。見つからず、見覚えにもならない手のうち、妖怪からいちばん遠ざかる手を選ぶ。
 * そういう手がなければ、見つからない手を、それもなければ待機を選ぶ。
 */
export const CAREFUL_BOT: Bot = (board, state) => {
  const alive = outcomesOf(board, state).filter(isAlive);
  const apart = alive.filter((outcome) => outcome.state.alerted.length === 0);
  const candidates = apart.length > 0 ? apart : alive;
  return pickBest(candidates, (outcome) => finiteDistance(board, outcome.state))?.action ?? WAIT;
};

/**
 * 欲張りのボット: 1手先だけを見て、見覚えを最優先する。
 * 見つからない手のうち、その手の得点がいちばん高い手を選ぶ。同点なら、妖怪にいちばん近づく手を選ぶ。
 */
export const GREEDY_BOT: Bot = (board, state) => {
  const alive = outcomesOf(board, state).filter(isAlive);
  // 得点の差を、距離の差より必ず重く見る
  const rank = (outcome: Outcome): number => outcome.state.score * 100 - finiteDistance(board, outcome.state);
  return pickBest(alive, rank)?.action ?? WAIT;
};

const LOOKAHEAD_DEPTH = 3;
const CAUGHT_VALUE = -1;

// depth 手先までで取れる最高の得点。見つかる道は CAUGHT_VALUE
const bestScoreWithin = (board: HourBoard, state: GameState, depth: number): number =>
  state.status === 'caught'
    ? CAUGHT_VALUE
    : depth === 0 || state.status === 'survived'
      ? state.score
      : Math.max(
          CAUGHT_VALUE,
          ...outcomesOf(board, state).map((outcome) => bestScoreWithin(board, outcome.state, depth - 1))
        );

/**
 * 3手先まで読むボット: 3手先までで得点がいちばん高くなる手を選ぶ。3手先までに見つかるしかない手は選ばない。
 * 同点なら、妖怪からいちばん遠ざかる手を選ぶ（読める範囲に見覚えの機会がなければ、慎重に動く）。
 */
export const LOOKAHEAD_BOT: Bot = (board, state) => {
  // 読んだ得点の差を、距離の差より必ず重く見る
  const rank = (outcome: Outcome): number =>
    bestScoreWithin(board, outcome.state, LOOKAHEAD_DEPTH - 1) * 100 + finiteDistance(board, outcome.state);
  return pickBest(outcomesOf(board, state), rank)?.action ?? WAIT;
};

/** 終わる（見つかる・生き延びる）までボットに打たせる */
export const runBot = (board: HourBoard, bot: Bot): BotRun => {
  const advance = (run: BotRun): BotRun => {
    if (run.final.status !== 'playing') return run;
    const action = bot(board, run.final);
    const result = resolveTurn(board, run.final, action);
    // ボットが打てない手を返したら、そこで止める（無限に回らないように）
    return result.ok ? advance({ route: [...run.route, action], final: result.value }) : run;
  };
  return advance({ route: [], final: createInitialState(board) });
};

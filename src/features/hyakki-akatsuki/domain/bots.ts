/**
 * 採用条件を確かめるためのボット（.docs/hyakki-20261225-01/design.md「生成と可解性の判定」）。
 * どれも乱数を使わず、同じ盤面なら同じ手を打つ。同点のときは ALL_ACTIONS の順で先のものを選ぶ。
 * 酔ったふりの歌は使わない。襟の守りは自動で働くが、身代わりになる手は「見つかる手」として避ける。
 */
import type { HourBoard } from './hour-board';
import { ALL_ACTIONS } from './choices';
import { placementsAt } from './danger';
import type { Position } from './position';
import { STARTING_CHARMS, createInitialState, resolveTurn } from './turn';
import type { Carried, Charms, GameState, PlayerAction } from './turn';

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

// 見つからない手（襟の守りが身代わりになる手も、見つかる手に数える）
const isFound = (state: GameState): boolean => state.status === 'caught' || state.guarded;

const isUnfound = (outcome: Outcome): boolean => !isFound(outcome.state);

// 見つからない手があればそれだけを、なければ打てる手のすべてを候補にする（守りがあれば助かる）
const preferUnfound = (outcomes: ReadonlyArray<Outcome>): ReadonlyArray<Outcome> => {
  const unfound = outcomes.filter(isUnfound);
  return unfound.length > 0 ? unfound : outcomes;
};

const distance = (a: Position, b: Position): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// 盤面にいるいちばん近い妖怪までの距離。誰もいなければ Infinity
const nearestYokaiDistance = (board: HourBoard, state: GameState): number =>
  Math.min(
    Infinity,
    ...placementsAt(board, state.step).map(({ position }) => distance(position, state.player))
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
  const unfound = preferUnfound(outcomesOf(board, state));
  const apart = unfound.filter((outcome) => outcome.state.alerted.length === 0);
  const candidates = apart.length > 0 ? apart : unfound;
  return pickBest(candidates, (outcome) => finiteDistance(board, outcome.state))?.action ?? WAIT;
};

/**
 * 欲張りのボット: 1手先だけを見て、見覚えを最優先する。
 * 見つからない手のうち、その手の得点がいちばん高い手を選ぶ。同点なら、妖怪にいちばん近づく手を選ぶ。
 */
export const GREEDY_BOT: Bot = (board, state) => {
  // 得点の差を、距離の差より必ず重く見る
  const rank = (outcome: Outcome): number => outcome.state.score * 100 - finiteDistance(board, outcome.state);
  return pickBest(preferUnfound(outcomesOf(board, state)), rank)?.action ?? WAIT;
};

const LOOKAHEAD_DEPTH = 3;
const CAUGHT_VALUE = -1;

// depth 手先までで取れる最高の得点。見つかる道（襟の守りが身代わりになる道も）は CAUGHT_VALUE
const bestScoreWithin = (board: HourBoard, state: GameState, depth: number): number =>
  isFound(state)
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

/** 終わる（見つかる・生き延びる）までボットに打たせる。carried は、前の刻までの得点と見覚えた種 */
export const runBot = (board: HourBoard, bot: Bot, charms: Charms = STARTING_CHARMS, carried?: Carried): BotRun => {
  const advance = (run: BotRun): BotRun => {
    if (run.final.status !== 'playing') return run;
    const action = bot(board, run.final);
    const result = resolveTurn(board, run.final, action);
    // ボットが打てない手を返したら、そこで止める（無限に回らないように）
    return result.ok ? advance({ route: [...run.route, action], final: result.value }) : run;
  };
  return advance({ route: [], final: createInitialState(board, charms, carried) });
};

/**
 * 刻を順に通して、ボットに打たせる。得点・見覚えた種・御札を次の刻へ持ち越す。
 * 見つかった刻で止まる（返す並びは、遊んだ刻のぶんだけ）。
 */
export const runBotNight = (boards: ReadonlyArray<HourBoard>, bot: Bot, charms: Charms = STARTING_CHARMS): ReadonlyArray<BotRun> =>
  boards.reduce<ReadonlyArray<BotRun>>((runs, board) => {
    const previous = runs[runs.length - 1]?.final;
    if (previous !== undefined && previous.status !== 'survived') return runs;
    return [
      ...runs,
      previous === undefined
        ? runBot(board, bot, charms)
        : runBot(board, bot, previous.charms, { score: previous.score, memorized: previous.memorized }),
    ];
  }, []);

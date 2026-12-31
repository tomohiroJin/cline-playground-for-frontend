/**
 * 1手の解決（.docs/hyakki-20261225-01/design.md「1手の解決順」）。
 *  1. プレイヤーが上下左右に1マス動く、または待機する。酔ったふりの歌を持っていれば、歌いながら打てる
 *  2. 行列が道筋を1マス進み、辻の妖怪がそれぞれの決まりで動く
 *  3. 新しい配置で危険マスにいれば、見つかる。襟の守りがあれば自動で1枚使って続行し、なければ終了する。
 *     歌いながらの手では、すべての危険が無効になる
 *  4. 見つからず、上下左右の隣に妖怪がいれば、その形を見覚える。
 *     見覚えた妖怪は、次の1手に限り上下左右の隣も危険マスに加わる（気づかれる）
 *
 * 送り狼（プレイヤーに反応する、ただ1体の妖怪）:
 *  - 位置は、プレイヤーの2手前の位置。3手目が済むまでは盤面にいない（2手目のあとに、開始位置へ現れる）
 *  - 危険マスを持たない。狼が盤面にいるとき、待機を2手続けると襲われる（見つかるのと同じ扱い）。
 *    1手目の待機は許される
 *  - 隣に来たとき、まだ見覚えていなければ見覚える。見覚えたあとは、隣にいても見覚えに数えない
 *    （あとをつけてくるので、何度も数えると待つだけで点が増えてしまう）。気づかれることもない
 * 乱数も時刻も使わない。同じ状態と同じ手からは、いつも同じ結果になる。
 */
import { adjacentYokaiAt, dangerCellsAt, isDangerAt, placementsAt, yokaiDangerCellsAt } from './danger';
import { isWalkable } from './hour-board';
import type { HourBoard } from './hour-board';
import { isSamePosition, movePosition } from './position';
import { CHARM_RULES, OKAMI_LAG, OKAMI_WAIT_LIMIT } from './rules';
import type { Direction, Position } from './position';
import { explainSightings, scoreSightings } from './score';
import type { ScoreGain } from './score';
import type { YokaiId } from './yokai';

export type GameStatus = 'playing' | 'survived' | 'caught';

export type GameState = {
  readonly player: Position;
  /** 済んだ手数 */
  readonly step: number;
  readonly status: GameStatus;
  readonly score: number;
  /** 直前の手まで、何手続けて見覚えたか */
  readonly streak: number;
  /** 見覚えた種（見覚えた順） */
  readonly memorized: ReadonlyArray<YokaiId>;
  /** 直前の手で見覚えられて、次の1手のあいだ気づいている妖怪 */
  readonly alerted: ReadonlyArray<YokaiId>;
  readonly charms: Charms;
  /** 直前の手で、襟の守りが身代わりになったか */
  readonly guarded: boolean;
  /** 直前の手まで、何手続けて待機したか */
  readonly waitStreak: number;
  /** この刻でプレイヤーがいた位置（新しい順に、直前の手の前・その前）。送り狼がたどる */
  readonly trail: ReadonlyArray<Position>;
};

/** 持っている御札 */
export type Charms = {
  /** 襟の守り（見つかったとき、自動で身代わりになる） */
  readonly collar: number;
  /** 酔ったふりの歌（自分で使う。その手のあいだ、すべての危険が無効になる） */
  readonly song: number;
};

export const STARTING_CHARMS: Charms = { collar: CHARM_RULES.collarAtStart, song: 0 };

export const NO_CHARMS: Charms = { collar: 0, song: 0 };

/** song: 酔ったふりの歌を歌いながら打つ */
export type PlayerAction = (
  | { readonly kind: 'move'; readonly direction: Direction }
  | { readonly kind: 'wait' }
) & { readonly song?: boolean };

/** blocked: 入れないマスへ動こうとした。finished: すでに終了している。no-song: 歌を持っていないのに歌おうとした */
export type TurnError = 'blocked' | 'finished' | 'no-song';

export type TurnResult =
  | { readonly ok: true; readonly value: GameState }
  | { readonly ok: false; readonly error: TurnError };

const fail = (error: TurnError): TurnResult => ({ ok: false, error });

/** 前の刻から持ち越すもの */
export type Carried = {
  readonly score: number;
  readonly memorized: ReadonlyArray<YokaiId>;
};

const NOTHING_CARRIED: Carried = { score: 0, memorized: [] };

/** charms を省くと、開始時の御札（襟の守り1枚）を持って始める。carried は、前の刻までの得点と見覚えた種 */
export const createInitialState = (
  board: HourBoard,
  charms: Charms = STARTING_CHARMS,
  carried: Carried = NOTHING_CARRIED
): GameState => ({
  player: board.playerStart,
  step: 0,
  status: 'playing',
  score: carried.score,
  streak: 0,
  memorized: carried.memorized,
  alerted: [],
  charms,
  guarded: false,
  waitStreak: 0,
  trail: [],
});

/** 送り狼のいるマス。この刻にいない、まだ現れていないときは undefined */
export const okamiPositionOf = (board: HourBoard, state: GameState): Position | undefined =>
  board.tsuji?.kind === 'okami' ? state.trail[OKAMI_LAG - 1] : undefined;

// いま待機すると、送り狼に襲われるか
const isOkamiReadyToAttack = (board: HourBoard, state: GameState): boolean =>
  okamiPositionOf(board, state) !== undefined && state.waitStreak >= OKAMI_WAIT_LIMIT - 1;

/** 次の手で危険になるマス（入れるマスだけ）。送り狼に襲われる待機なら、いまいるマスも含む */
export const nextDangerCellsOf = (board: HourBoard, state: GameState): ReadonlyArray<Position> => {
  const cells = dangerCellsAt(board, state.step + 1, state.alerted);
  return isOkamiReadyToAttack(board, state) && !cells.some((cell) => isSamePosition(cell, state.player))
    ? [...cells, state.player]
    : cells;
};

const destinationOf = (player: Position, action: PlayerAction): Position =>
  action.kind === 'move' ? movePosition(player, action.direction) : player;

const addNewSpecies = (memorized: ReadonlyArray<YokaiId>, sighted: ReadonlyArray<YokaiId>): ReadonlyArray<YokaiId> => [
  ...memorized,
  ...sighted.filter((yokai) => !memorized.includes(yokai)),
];

const songsEarnedBy = (speciesCount: number): number => Math.floor(speciesCount / CHARM_RULES.speciesPerSong);

// 新しい種が3体そろうごとに歌を1回分もらう。御札は合わせて maxTotal まで
const grantSongs = (charms: Charms, speciesBefore: number, speciesAfter: number): Charms => ({
  collar: charms.collar,
  song: Math.min(
    charms.song + songsEarnedBy(speciesAfter) - songsEarnedBy(speciesBefore),
    Math.max(CHARM_RULES.maxTotal - charms.collar, charms.song)
  ),
});

const scoreForSurviving = (board: HourBoard, hasSurvived: boolean): number => (hasSurvived ? board.surviveBonus : 0);

type Arrival = {
  readonly player: Position;
  readonly step: number;
  /** この手で歌を使ったぶんを引いたあとの御札 */
  readonly charms: Charms;
  readonly waitStreak: number;
  readonly trail: ReadonlyArray<Position>;
};

const isOrthogonallyAdjacent = (a: Position, b: Position): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

// 送り狼が隣に来ていて、まだ見覚えていなければ、見覚える
const sightOkami = (board: HourBoard, state: GameState, arrival: Arrival): ReadonlyArray<YokaiId> => {
  const okami = board.tsuji?.kind === 'okami' ? arrival.trail[OKAMI_LAG - 1] : undefined;
  return okami !== undefined && isOrthogonallyAdjacent(okami, arrival.player) && !state.memorized.includes('okami')
    ? ['okami']
    : [];
};

// 見つからなかった手の後始末: 見覚え、得点、歌をもらう、手数の上限の判定
const settleSafeTurn = (board: HourBoard, state: GameState, arrival: Arrival): GameState => {
  const { player, step, charms, waitStreak, trail } = arrival;
  const sighted = [...adjacentYokaiAt(board, step, player), ...sightOkami(board, state, arrival)];
  const streak = sighted.length > 0 ? state.streak + 1 : 0;
  const hasSurvived = step >= board.turnLimit;
  const memorized = addNewSpecies(state.memorized, sighted);
  return {
    player,
    step,
    status: hasSurvived ? 'survived' : 'playing',
    score:
      state.score +
      scoreSightings({ sighted, memorized: state.memorized, streak }) +
      scoreForSurviving(board, hasSurvived),
    streak,
    memorized,
    alerted: sighted,
    charms: grantSongs(charms, state.memorized.length, memorized.length),
    guarded: false,
    waitStreak,
    trail,
  };
};

// 見つかった手の後始末: 襟の守りがあれば身代わりにして続行し（見覚えはない）、なければ終了する
const settleFoundTurn = (board: HourBoard, state: GameState, arrival: Arrival): GameState => {
  const { player, step, charms, waitStreak, trail } = arrival;
  const hasSurvived = step >= board.turnLimit;
  return charms.collar > 0
    ? {
        ...state,
        player,
        step,
        status: hasSurvived ? 'survived' : 'playing',
        score: state.score + scoreForSurviving(board, hasSurvived),
        streak: 0,
        alerted: [],
        charms: { ...charms, collar: charms.collar - 1 },
        guarded: true,
        waitStreak,
        trail,
      }
    : { ...state, player, step, status: 'caught', alerted: [], charms, guarded: false, waitStreak, trail };
};

export const resolveTurn = (board: HourBoard, state: GameState, action: PlayerAction): TurnResult => {
  if (state.status !== 'playing') return fail('finished');
  const isSinging = action.song === true;
  if (isSinging && state.charms.song <= 0) return fail('no-song');

  const player = destinationOf(state.player, action);
  if (!isWalkable(board, player)) return fail('blocked');

  const step = state.step + 1;
  const arrival: Arrival = {
    player,
    step,
    charms: isSinging ? { ...state.charms, song: state.charms.song - 1 } : state.charms,
    waitStreak: action.kind === 'wait' ? state.waitStreak + 1 : 0,
    trail: [state.player, ...state.trail].slice(0, OKAMI_LAG),
  };
  const isAttacked = action.kind === 'wait' && isOkamiReadyToAttack(board, state);
  // 歌いながらの手では、すべての危険が無効になる
  const isFound = !isSinging && (isAttacked || isDangerAt(board, step, state.alerted, player));
  return { ok: true, value: isFound ? settleFoundTurn(board, state, arrival) : settleSafeTurn(board, state, arrival) };
};

/**
 * 見つかって終わった手で、プレイヤーを見つけた妖怪（before がその手の前、after がその手のあと）。
 * 危険マスが重なっていたら、行列の前にいる妖怪（辻の妖怪は最後）。危険マスにいなかったのなら、待機を続けて襲ってきた送り狼。
 * 見つかって終わっていなければ undefined。
 */
export const finderOf = (board: HourBoard, before: GameState, after: GameState): YokaiId | undefined => {
  if (after.status !== 'caught') return undefined;
  const finder = placementsAt(board, after.step).find(({ yokai }) =>
    yokaiDangerCellsAt(board, yokai, after.step, before.alerted.includes(yokai)).some((cell) =>
      isSamePosition(cell, after.player)
    )
  );
  return finder?.yokai ?? (board.tsuji?.kind === 'okami' ? 'okami' : undefined);
};

/**
 * 見つかって終わった手で、プレイヤーを見つけた妖怪の危険マス（before がその手の前、after がその手のあと）。
 * 送り狼は危険マスを持たないので、襲われたマス（プレイヤーのいるマス）だけを返す。見つかって終わっていなければ空。
 */
export const foundCellsOf = (board: HourBoard, before: GameState, after: GameState): ReadonlyArray<Position> => {
  const finder = finderOf(board, before, after);
  if (finder === undefined) return [];
  const cells = yokaiDangerCellsAt(board, finder, after.step, before.alerted.includes(finder));
  return cells.length > 0 ? cells : [after.player];
};

/** その手で増えた得点の理由。合計は、before と after の得点の差に等しい */
export const gainsOf = (board: HourBoard, before: GameState, after: GameState): ReadonlyArray<ScoreGain> => [
  // 見つかった手・身代わりになった手では、alerted が空なので、見覚えの理由は付かない
  ...explainSightings({ sighted: after.alerted, memorized: before.memorized, streak: after.streak }),
  ...(after.status === 'survived' ? [{ kind: 'survived' as const, count: 1, points: board.surviveBonus }] : []),
];

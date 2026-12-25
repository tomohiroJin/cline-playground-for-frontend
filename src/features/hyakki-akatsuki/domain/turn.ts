/**
 * 1手の解決（.docs/hyakki-20261225-01/design.md「1手の解決順」。辻の妖怪はまだ無い）。
 *  1. プレイヤーが上下左右に1マス動く、または待機する。酔ったふりの歌を持っていれば、歌いながら打てる
 *  2. 行列が道筋を1マス進む
 *  3. 新しい配置で危険マスにいれば、見つかる。襟の守りがあれば自動で1枚使って続行し、なければ終了する。
 *     歌いながらの手では、すべての危険が無効になる
 *  4. 見つからず、上下左右の隣に妖怪がいれば、その形を見覚える。
 *     見覚えた妖怪は、次の1手に限り上下左右の隣も危険マスに加わる（気づかれる）
 * 乱数も時刻も使わない。同じ状態と同じ手からは、いつも同じ結果になる。
 */
import { isWalkable } from './boar-hour';
import type { HourBoard } from './boar-hour';
import { adjacentYokaiAt, isDangerAt } from './danger';
import { movePosition } from './position';
import { CHARM_RULES } from './rules';
import type { Direction, Position } from './position';
import { SCORE, scoreSightings } from './score';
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

/** charms を省くと、開始時の御札（襟の守り1枚）を持って始める */
export const createInitialState = (board: HourBoard, charms: Charms = STARTING_CHARMS): GameState => ({
  player: board.playerStart,
  step: 0,
  status: 'playing',
  score: 0,
  streak: 0,
  memorized: [],
  alerted: [],
  charms,
  guarded: false,
});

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

const scoreForSurviving = (hasSurvived: boolean): number => (hasSurvived ? SCORE.hourSurvived : 0);

type Arrival = {
  readonly player: Position;
  readonly step: number;
  /** この手で歌を使ったぶんを引いたあとの御札 */
  readonly charms: Charms;
};

// 見つからなかった手の後始末: 見覚え、得点、歌をもらう、手数の上限の判定
const settleSafeTurn = (board: HourBoard, state: GameState, { player, step, charms }: Arrival): GameState => {
  const sighted = adjacentYokaiAt(board, step, player);
  const streak = sighted.length > 0 ? state.streak + 1 : 0;
  const hasSurvived = step >= board.turnLimit;
  const memorized = addNewSpecies(state.memorized, sighted);
  return {
    player,
    step,
    status: hasSurvived ? 'survived' : 'playing',
    score:
      state.score + scoreSightings({ sighted, memorized: state.memorized, streak }) + scoreForSurviving(hasSurvived),
    streak,
    memorized,
    alerted: sighted,
    charms: grantSongs(charms, state.memorized.length, memorized.length),
    guarded: false,
  };
};

// 見つかった手の後始末: 襟の守りがあれば身代わりにして続行し（見覚えはない）、なければ終了する
const settleFoundTurn = (board: HourBoard, state: GameState, { player, step, charms }: Arrival): GameState => {
  const hasSurvived = step >= board.turnLimit;
  return charms.collar > 0
    ? {
        ...state,
        player,
        step,
        status: hasSurvived ? 'survived' : 'playing',
        score: state.score + scoreForSurviving(hasSurvived),
        streak: 0,
        alerted: [],
        charms: { ...charms, collar: charms.collar - 1 },
        guarded: true,
      }
    : { ...state, player, step, status: 'caught', alerted: [], charms, guarded: false };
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
  };
  // 歌いながらの手では、すべての危険が無効になる
  const isFound = !isSinging && isDangerAt(board, step, state.alerted, player);
  return { ok: true, value: isFound ? settleFoundTurn(board, state, arrival) : settleSafeTurn(board, state, arrival) };
};

/**
 * 生還できる手順と最善点の探索（.docs/hyakki-20261225-01/design.md「生成と可解性の判定」）。
 * 1手の解決（turn.ts）と同じ決まりを、事前計算した表（stepTableAt）の上でたどる。
 *  - findSurvivalRoute: 御札を使わずに生還できる手順（採用条件1）
 *  - solveBestScore: 最善点。御札を使う手（守りの身代わり、歌いながらの手）も含めて探す
 *
 * 気づいている妖怪は、ふつうは「手数とマス」から決まる（その時点で隣にいる妖怪）ので、状態に含めない。
 * 守りが身代わりになった直後だけは誰にも気づかれていないので、その印（quiet）を状態に持つ。
 */
import { isWalkable } from './boar-hour';
import type { HourBoard } from './boar-hour';
import { ALL_ACTIONS } from './choices';
import { stepTableAt, toCellIndex } from './danger';
import { BOARD_SIZE, movePosition } from './position';
import type { Position } from './position';
import { CHARM_RULES } from './rules';
import { SCORE } from './score';
import { NO_CHARMS, STARTING_CHARMS } from './turn';
import type { PlayerAction } from './turn';

const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;
const NO_CELL = -1;
const UNREACHABLE = -1;

const toPosition = (cellIndex: number): Position => ({ x: cellIndex % BOARD_SIZE, y: Math.floor(cellIndex / BOARD_SIZE) });

const destinationOf = (position: Position, action: PlayerAction): Position =>
  action.kind === 'move' ? movePosition(position, action.direction) : position;

// 各マスから、5つの手（ALL_ACTIONS の順）で行けるマス。入れないなら NO_CELL
const buildMoveTable = (board: HourBoard): ReadonlyArray<ReadonlyArray<number>> =>
  Array.from({ length: CELL_COUNT }, (_, cellIndex) =>
    ALL_ACTIONS.map((action) => {
      const destination = destinationOf(toPosition(cellIndex), action);
      return isWalkable(board, destination) ? toCellIndex(destination) : NO_CELL;
    })
  );

// from のマスで手を終えたあと、次の手（step 手目）で to のマスに入ると見つかるか
const isCaughtAt = (board: HourBoard, step: number, from: number, to: number): boolean => {
  const table = stepTableAt(board, step);
  const alertedMask = stepTableAt(board, step - 1).adjacentMask[from];
  return table.baseDanger[to] === 1 || (table.adjacentMask[to] & alertedMask) !== 0;
};

// 0手目は、まだ誰にも気づかれていない
const isCaughtOnTurn = (board: HourBoard, step: number, from: number, to: number): boolean =>
  step === 1 ? stepTableAt(board, 1).baseDanger[to] === 1 : isCaughtAt(board, step, from, to);

/**
 * 御札を使わずに最後まで生き延びる手順を、幅優先探索で1つ探す。無ければ undefined。
 */
export const findSurvivalRoute = (board: HourBoard): ReadonlyArray<PlayerAction> | undefined => {
  const moves = buildMoveTable(board);
  const start = toCellIndex(board.playerStart);
  // layers[step][cell] = その手数でそのマスに生きて立てるなら、そこへ来た手（ALL_ACTIONS の番号）と元のマス
  const layers: Array<Map<number, { readonly from: number; readonly action: number }>> = [new Map([[start, { from: NO_CELL, action: -1 }]])];
  for (let step = 1; step <= board.turnLimit; step += 1) {
    const layer = new Map<number, { readonly from: number; readonly action: number }>();
    layers[step - 1].forEach((_, from) => {
      moves[from].forEach((to, action) => {
        if (to !== NO_CELL && !layer.has(to) && !isCaughtOnTurn(board, step, from, to)) layer.set(to, { from, action });
      });
    });
    if (layer.size === 0) return undefined;
    layers.push(layer);
  }

  // 最後の層のどれか1マスから、来た道を逆にたどる
  const route: PlayerAction[] = [];
  let cell: number = layers[board.turnLimit].keys().next().value ?? NO_CELL;
  for (let step = board.turnLimit; step >= 1; step -= 1) {
    const arrival = layers[step].get(cell);
    if (arrival === undefined) return undefined;
    route.unshift(ALL_ACTIONS[arrival.action]);
    cell = arrival.from;
  }
  return route;
};

const countBits = (mask: number): number => (mask === 0 ? 0 : (mask & 1) + countBits(mask >>> 1));

// その手で sighted を見覚えたときの得点（score.ts の scoreSightings と同じ決まり）
const scoreSightedMask = (sighted: number, memorized: number, streak: number): number =>
  sighted === 0
    ? 0
    : countBits(sighted & ~memorized) * SCORE.newSpecies +
      countBits(sighted & memorized) * SCORE.knownSpecies +
      (streak >= 2 ? SCORE.streakUnit * streak : 0);

const songsEarnedBy = (speciesCount: number): number => Math.floor(speciesCount / CHARM_RULES.speciesPerSong);

export type BestScore = {
  readonly score: number;
  readonly route: ReadonlyArray<PlayerAction>;
  /** 探索で調べた状態の数（判定の重さの目安。実時間と違い、実行環境で変わらない） */
  readonly explored: number;
};

// 探索の状態。quiet は「直前の手で襟の守りが身代わりになり、誰にも気づかれていない」
type SearchState = {
  readonly step: number;
  readonly cell: number;
  readonly memorized: number;
  readonly streak: number;
  readonly collar: number;
  readonly song: number;
  readonly quiet: boolean;
};

type SearchMove = {
  readonly action: PlayerAction;
  readonly gain: number;
  readonly next: SearchState;
};

type SearchValue = {
  /** ここから先で取れる最高点。生還できなければ UNREACHABLE */
  readonly value: number;
  readonly move: SearchMove | undefined;
};

const SONG_ACTIONS: ReadonlyArray<PlayerAction> = ALL_ACTIONS.map((action) => ({ ...action, song: true }));

/** with-charms: 襟の守り1枚から始め、もらった歌も使う。without-charms: 守りを持たず、歌も使わない */
export type CharmMode = 'with-charms' | 'without-charms';

/**
 * 最善点（生き延びたときの最高得点）と、その手順を1つ返す。生還できなければ undefined。
 * 届く状態だけを、先の手番から覚えながらたどる（メモ化した深さ優先探索）。
 */
export const solveBestScore = (board: HourBoard, mode: CharmMode = 'with-charms'): BestScore | undefined => {
  const canUseCharms = mode === 'with-charms';
  const charms = canUseCharms ? STARTING_CHARMS : NO_CHARMS;
  const moves = buildMoveTable(board);
  const limit = board.turnLimit;
  const maskCount = 1 << board.members.length;
  const streakCount = limit + 1;
  const charmCount = CHARM_RULES.maxTotal + 1;

  const keyOf = (state: SearchState): number =>
    (((((state.step * CELL_COUNT + state.cell) * maskCount + state.memorized) * streakCount + state.streak) * charmCount +
      state.collar) *
      charmCount +
      state.song) *
      2 +
    (state.quiet ? 1 : 0);

  // state から、actionIndex 番目の手（isSinging なら歌いながら）を打った結果。打てない・見つかって終わる手は undefined
  const moveFrom = (state: SearchState, actionIndex: number, isSinging: boolean): SearchMove | undefined => {
    const to = moves[state.cell][actionIndex];
    if (to === NO_CELL || (isSinging && state.song === 0)) return undefined;
    const step = state.step + 1;
    const table = stepTableAt(board, step);
    const alertedMask = state.quiet || state.step === 0 ? 0 : stepTableAt(board, state.step).adjacentMask[state.cell];
    const isFound = !isSinging && (table.baseDanger[to] === 1 || (table.adjacentMask[to] & alertedMask) !== 0);
    const action = (isSinging ? SONG_ACTIONS : ALL_ACTIONS)[actionIndex];
    const song = isSinging ? state.song - 1 : state.song;

    if (isFound) {
      return state.collar === 0
        ? undefined
        : {
            action,
            gain: 0,
            next: { step, cell: to, memorized: state.memorized, streak: 0, collar: state.collar - 1, song, quiet: true },
          };
    }
    const sighted = table.adjacentMask[to];
    const streak = sighted === 0 ? 0 : state.streak + 1;
    const memorized = state.memorized | sighted;
    const earned = songsEarnedBy(countBits(memorized)) - songsEarnedBy(countBits(state.memorized));
    return {
      action,
      gain: scoreSightedMask(sighted, state.memorized, streak),
      next: {
        step,
        cell: to,
        memorized,
        streak,
        collar: state.collar,
        song: Math.min(song + earned, Math.max(CHARM_RULES.maxTotal - state.collar, song)),
        quiet: false,
      },
    };
  };

  const memo = new Map<number, SearchValue>();
  const solve = (state: SearchState): SearchValue => {
    if (state.step === limit) return { value: SCORE.hourSurvived, move: undefined };
    const key = keyOf(state);
    const known = memo.get(key);
    if (known !== undefined) return known;

    let best: SearchValue = { value: UNREACHABLE, move: undefined };
    for (const isSinging of canUseCharms ? [false, true] : [false]) {
      for (let actionIndex = 0; actionIndex < ALL_ACTIONS.length; actionIndex += 1) {
        const move = moveFrom(state, actionIndex, isSinging);
        if (move === undefined) continue;
        const rest = solve(move.next).value;
        if (rest !== UNREACHABLE && move.gain + rest > best.value) best = { value: move.gain + rest, move };
      }
    }
    memo.set(key, best);
    return best;
  };

  const start: SearchState = {
    step: 0,
    cell: toCellIndex(board.playerStart),
    memorized: 0,
    streak: 0,
    collar: charms.collar,
    song: charms.song,
    quiet: false,
  };
  const score = solve(start).value;
  if (score === UNREACHABLE) return undefined;

  // 覚えておいた「いちばん良い手」を、先頭から順にたどる
  const route: PlayerAction[] = [];
  let state = start;
  while (state.step < limit) {
    const { move } = solve(state);
    if (move === undefined) return undefined;
    route.push(move.action);
    state = move.next;
  }
  return { score, route, explored: memo.size };
};

/**
 * 1手目から最後の手までの、手番ごとの安全なマス（入れて、誰にも気づかれていなければ危険でないマス）の数。
 */
export const countSafeCells = (board: HourBoard): ReadonlyArray<number> =>
  Array.from({ length: board.turnLimit }, (_, index) => {
    const { baseDanger } = stepTableAt(board, index + 1);
    return Array.from({ length: CELL_COUNT }, (_, cellIndex) => cellIndex).filter(
      (cellIndex) => baseDanger[cellIndex] === 0 && isWalkable(board, toPosition(cellIndex))
    ).length;
  });

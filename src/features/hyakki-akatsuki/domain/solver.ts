/**
 * 生還できる手順と最善点の探索（.docs/hyakki-20261225-01/design.md「生成と可解性の判定」）。
 * 御札は使わない前提。1手の解決（turn.ts）と同じ決まりを、事前計算した表（stepTableAt）の上でたどる。
 *
 * 探索の状態は「手数・プレイヤーのマス・見覚えた種・連続回数」。
 * 気づいている妖怪は「手数とマス」から決まる（その時点で隣にいる妖怪）ので、状態に含めない。
 */
import { isWalkable } from './boar-hour';
import type { HourBoard } from './boar-hour';
import { ALL_ACTIONS } from './choices';
import { stepTableAt, toCellIndex } from './danger';
import { BOARD_SIZE, movePosition } from './position';
import type { Position } from './position';
import { SCORE } from './score';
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

export type BestScore = {
  readonly score: number;
  readonly route: ReadonlyArray<PlayerAction>;
};

/**
 * 最善点（御札なしで生き延びたときの最高得点）と、その手順を1つ返す。生還できなければ undefined。
 * 後ろの手番から順に「ここから先で取れる最高点」を埋めていく（動的計画法）。
 */
export const solveBestScore = (board: HourBoard): BestScore | undefined => {
  const moves = buildMoveTable(board);
  const limit = board.turnLimit;
  const maskCount = 1 << board.members.length;
  const streakCount = limit + 1;
  const stateIndex = (cell: number, memorized: number, streak: number): number =>
    (cell * maskCount + memorized) * streakCount + streak;
  const layerSize = CELL_COUNT * maskCount * streakCount;

  // future[step][state] = step 手目を終えてその状態にいるとき、残りの手で取れる最高点。生還できなければ UNREACHABLE
  const future: Int32Array[] = Array.from({ length: limit + 1 }, () => new Int32Array(layerSize));

  // step 手目を終えた状態 (from, memorized, streak) から、action の手を打ったときの、その手の得点と次の状態
  const stepInto = (step: number, from: number, memorized: number, streak: number, action: number) => {
    const to = moves[from][action];
    if (to === NO_CELL || isCaughtOnTurn(board, step + 1, from, to)) return undefined;
    const sighted = stepTableAt(board, step + 1).adjacentMask[to];
    const nextStreak = sighted === 0 ? 0 : streak + 1;
    return {
      gain: scoreSightedMask(sighted, memorized, nextStreak),
      to,
      memorized: memorized | sighted,
      streak: nextStreak,
    };
  };

  const bestFrom = (step: number, from: number, memorized: number, streak: number): { value: number; action: number } => {
    let best = { value: UNREACHABLE, action: -1 };
    for (let action = 0; action < ALL_ACTIONS.length; action += 1) {
      const next = stepInto(step, from, memorized, streak, action);
      if (next === undefined) continue;
      const rest = future[step + 1][stateIndex(next.to, next.memorized, next.streak)];
      if (rest !== UNREACHABLE && next.gain + rest > best.value) best = { value: next.gain + rest, action };
    }
    return best;
  };

  future[limit].fill(SCORE.hourSurvived);
  for (let step = limit - 1; step >= 0; step -= 1) {
    for (let cell = 0; cell < CELL_COUNT; cell += 1) {
      for (let memorized = 0; memorized < maskCount; memorized += 1) {
        // step 手目までに続けて見覚えられるのは、多くても step 回
        for (let streak = 0; streak <= step; streak += 1) {
          future[step][stateIndex(cell, memorized, streak)] = bestFrom(step, cell, memorized, streak).value;
        }
      }
    }
  }

  const start = toCellIndex(board.playerStart);
  const score = future[0][stateIndex(start, 0, 0)];
  if (score === UNREACHABLE) return undefined;

  // 表を先頭からたどって、最高点になる手を順に拾う
  const route: PlayerAction[] = [];
  let state = { cell: start, memorized: 0, streak: 0 };
  for (let step = 0; step < limit; step += 1) {
    const { action } = bestFrom(step, state.cell, state.memorized, state.streak);
    const next = stepInto(step, state.cell, state.memorized, state.streak, action);
    if (next === undefined) return undefined;
    route.push(ALL_ACTIONS[action]);
    state = { cell: next.to, memorized: next.memorized, streak: next.streak };
  }
  return { score, route };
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

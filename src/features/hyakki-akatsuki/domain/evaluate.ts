/**
 * 盤面の採用条件（.docs/hyakki-20261225-01/design.md「生成と可解性の判定」）。
 * シードから作った盤面を確かめ、条件に外れたら作り直す。
 *
 * 1盤面ごとに確かめる条件:
 *  - collision: 2体が同じマスに重なる手番がない（十字の道筋のための、生成側の決まり）
 *  - 条件1 unsolvable: 御札を使わずに生還できる手順がある
 *  - 条件2 few-safe-cells: どの手番でも安全なマスが2つ以上ある
 *  - 条件3 careful-too-high: 慎重なボットの得点が最善点の35%以下
 *  - 条件5 lookahead-out-of-range: 3手先まで読むボットの得点が、慎重なボットと最善点の間
 *  - start-in-danger: 開始位置が、0手目の危険マスに入っていない（鬼火の周回路のための、生成側の決まり）
 * 条件4（欲張りのボットが100シード中50%以上で見つかる）は盤面の集まりについての条件なので、テストで確かめる。
 * 条件4は、御札を持たせずに測る（確定。.docs/hyakki-20261225-01/decisions.md）。
 * どの刻も、その刻だけを最初の状態（見覚えた種なし、襟の守り1枚）から遊ぶものとして確かめる。
 * 最善点は御札（襟の守り・酔ったふりの歌）も使った最高得点。ボットは襟の守りを持って歩くが、歌は使わない。
 */
import { CAREFUL_BOT, LOOKAHEAD_BOT, runBot } from './bots';
import type { BotRun } from './bots';
import type { HourBoard } from './hour-board';
import { isDangerAt, placementsAt } from './danger';
import { generateHour } from './generate';
import type { GeneratedBoard } from './generate';
import { toPositionKey } from './position';
import { countSafeCells, findSurvivalRoute, solveBestScore } from './solver';
import type { BestScore } from './solver';
import { ADOPTION, HOUR_IDS } from './rules';
import type { HourId, ProcessionScale } from './rules';
import type { PlayerAction } from './turn';

/** 1つのシードで作り直す回数の上限 */
export const MAX_ATTEMPTS = ADOPTION.maxAttempts;

export { ADOPTION };

export type AdoptionFailure =
  | 'collision'
  | 'start-in-danger'
  | 'unsolvable'
  | 'few-safe-cells'
  | 'careful-too-high'
  | 'lookahead-out-of-range';

export type BoardReport = {
  readonly survivalRoute: ReadonlyArray<PlayerAction> | undefined;
  readonly best: BestScore | undefined;
  /** 手番ごとの安全なマスの数の、いちばん少ない値 */
  readonly minSafeCells: number;
  readonly careful: BotRun;
  readonly lookahead: BotRun;
  /** 外れた条件。空なら採用できる */
  readonly failures: ReadonlyArray<AdoptionFailure>;
};

export type AdoptedBoard = GeneratedBoard & {
  /** 今夜の最善点 */
  readonly bestScore: number;
  readonly bestRoute: ReadonlyArray<PlayerAction>;
  readonly report: BoardReport;
};

/** 2体が同じマスに重なる手番があるか（辻の妖怪も含む。送り狼は除く） */
export const hasCollision = (board: HourBoard): boolean =>
  Array.from({ length: board.turnLimit + 1 }, (_, step) => step).some((step) => {
    const keys = placementsAt(board, step).map(({ position }) => toPositionKey(position));
    return new Set(keys).size !== keys.length;
  });

// 生成側の決まり（探索をしなくても分かる）に外れているか
const hasLayoutFault = (board: HourBoard): boolean => hasCollision(board) || isDangerAt(board, 0, [], board.playerStart);

export const evaluateBoard = (board: HourBoard): BoardReport => {
  const survivalRoute = findSurvivalRoute(board);
  const best = solveBestScore(board);
  const minSafeCells = Math.min(...countSafeCells(board));
  const careful = runBot(board, CAREFUL_BOT);
  const lookahead = runBot(board, LOOKAHEAD_BOT);
  const carefulScore = careful.final.score;
  const lookaheadScore = lookahead.final.score;

  const checks: ReadonlyArray<readonly [AdoptionFailure, boolean]> = [
    ['collision', hasCollision(board)],
    ['start-in-danger', isDangerAt(board, 0, [], board.playerStart)],
    ['unsolvable', survivalRoute === undefined || best === undefined],
    ['few-safe-cells', minSafeCells < ADOPTION.minSafeCells],
    ['careful-too-high', best !== undefined && carefulScore > best.score * ADOPTION.carefulRatioMax],
    ['lookahead-out-of-range', best !== undefined && (lookaheadScore < carefulScore || lookaheadScore > best.score)],
  ];
  return {
    survivalRoute,
    best,
    minSafeCells,
    careful,
    lookahead,
    failures: checks.filter(([, hasFailed]) => hasFailed).map(([failure]) => failure),
  };
};

const tryAdopt = (seed: number, hour: HourId, attempt: number, scale: ProcessionScale): AdoptedBoard | undefined => {
  const generated = generateHour(seed, hour, attempt, scale);
  // 重い探索の前に、すぐ分かる決まりで落とす
  if (hasLayoutFault(generated.board)) return undefined;
  const report = evaluateBoard(generated.board);
  return report.failures.length === 0 && report.best !== undefined
    ? { ...generated, bestScore: report.best.score, bestRoute: report.best.route, report }
    : undefined;
};

/**
 * シードから、採用条件に合う hour の刻の盤面を作る。合わなければ MAX_ATTEMPTS 回まで作り直す。
 * それでも合わなければ undefined。
 */
export const adoptHour = (seed: number, hour: HourId, scale: ProcessionScale = 'usual'): AdoptedBoard | undefined =>
  Array.from({ length: MAX_ATTEMPTS }, (_, attempt) => attempt).reduce<AdoptedBoard | undefined>(
    (adopted, attempt) => adopted ?? tryAdopt(seed, hour, attempt, scale),
    undefined
  );

export const adoptBoarHour = (seed: number): AdoptedBoard | undefined => adoptHour(seed, 'boar');

/**
 * シードから、四刻（亥・子・丑・寅）の盤面を作る。どれか1つでも作れなければ undefined。
 * scale が grand なら、各刻の行列が1体多い（百鬼夜行日の「大行列」）。採用条件は、ふだんの盤面と同じ。
 */
export const adoptNight = (seed: number, scale: ProcessionScale = 'usual'): ReadonlyArray<AdoptedBoard> | undefined => {
  const hours = HOUR_IDS.map((hour) => adoptHour(seed, hour, scale));
  return hours.every((hour): hour is AdoptedBoard => hour !== undefined) ? hours : undefined;
};

/**
 * 朱印。見立てに正解した時点の塗り進み具合で決まる（design.md「ルール」）。
 * 境目は仮の値で、12/30 の判定で調整する（decisions.md）。変えるときはこのファイルの定数だけを直す。
 */
import type { Board } from './board';
import type { Grid } from './grid';

export type Seal = 'kinshu' | 'shu' | 'sumi';

/** 塗り進み具合がこの値以上のとき、その朱印になる。shu 未満は金朱 */
export const SEAL_THRESHOLDS = {
  shu: 0.5,
  sumi: 0.8,
} as const;

export const SEAL_LABELS: Readonly<Record<Seal, string>> = {
  kinshu: '金朱',
  shu: '朱',
  sumi: '墨',
};

/** 見立てが開く境目。塗ったマスの数が、塗るべき総マス数のこの割合に達したら開く */
export const MITATE_OPEN_RATIO = 0.25;

/** 1問の見立ての経過 */
export type Mitate = {
  /** 外した回数 */
  readonly missCount: number;
  /** 正解した時点の塗り進み具合。まだ正解していなければ undefined */
  readonly hitProgress: number | undefined;
};

/** 塗り進み具合（正しく塗ったマス数 ÷ 塗るべき総マス数）。0〜1 */
export const computePaintProgress = (board: Board, solution: Grid): number => {
  const targets = solution.flatMap((cells, row) =>
    cells.map((filled, col) => ({ filled, painted: board[row]?.[col] === 'filled' })),
  );
  const total = targets.filter(({ filled }) => filled).length;
  return total === 0 ? 0 : targets.filter(({ filled, painted }) => filled && painted).length / total;
};

/** 塗ったマスの数。正しいかどうかは問わない（×は数えない） */
const countPlaced = (board: Board): number => board.flat().filter((mark) => mark === 'filled').length;

/** 塗るべき総マス数。数字の合計と同じなので、画面に出しても答えは漏れない */
const countTargets = (solution: Grid): number => solution.flat().filter(Boolean).length;

/** 塗ったマスの数の割合（塗ったマスの数 ÷ 塗るべき総マス数）。正しいかどうかは問わないので、変わり目から正誤は分からない */
export const computePlacedRatio = (board: Board, solution: Grid): number => {
  const total = countTargets(solution);
  return total === 0 ? 0 : countPlaced(board) / total;
};

/**
 * 見立てが開くまで、あと何マス塗ればよいか。0 なら開く。
 * 置いた数だけで数える（正しく塗れた数で数えると、減り方から正誤が分かってしまうため）。
 */
export const countUntilMitate = (board: Board, solution: Grid): number =>
  Math.max(0, Math.ceil(countTargets(solution) * MITATE_OPEN_RATIO) - countPlaced(board));

/** 朱印の良さ。大きいほど良い */
const SEAL_RANKS: Readonly<Record<Seal, number>> = { sumi: 0, shu: 1, kinshu: 2 };

/** 朱印を決める。外したことがある、または正解しないまま写し終えたときは墨 */
export const decideSeal = ({ missCount, hitProgress }: Mitate): Seal => {
  if (missCount > 0 || hitProgress === undefined || hitProgress >= SEAL_THRESHOLDS.sumi) return 'sumi';
  return hitProgress >= SEAL_THRESHOLDS.shu ? 'shu' : 'kinshu';
};

/** 2回写したうちの、朱印の良いほうの見立て。同じなら、先のもの */
export const pickBetterMitate = (first: Mitate, second: Mitate): Mitate =>
  SEAL_RANKS[decideSeal(second)] > SEAL_RANKS[decideSeal(first)] ? second : first;

/**
 * いま当てたときの朱印の目安。塗り進み具合ではなく、塗ったマスの数（正しいかどうかは問わない）で数える。
 * 正しく塗れた割合で出すと、表示の変わり目から正誤が分かってしまうため。塗るべき総マス数は、数字の合計から分かる。
 * まちがえて塗ったマスがあると、実際の朱印は目安より良くなることはあっても、悪くなることは無い。
 */
export const forecastSeal = (board: Board, solution: Grid, { missCount }: Mitate): Seal =>
  decideSeal({ missCount, hitProgress: computePlacedRatio(board, solution) });

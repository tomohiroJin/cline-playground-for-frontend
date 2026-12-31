/**
 * 控えの続き（謎かけ）が、写している途中で1字ずつ読めるようになる決まり。
 * 塗りが50%を超えてから（金朱の期限の後）、行か列がそろうたびに1字ずつ現れる。最後の1字は写し終えるまで残す。
 * 塗ったマスの数と、数字とそろったかだけで決め、答えの絵とは照合しない。
 */
import type { Board } from './board';
import type { Grid } from './grid';
import { computePlacedRatio, SEAL_THRESHOLDS } from './seal';

/** 塗りがこの割合を超えるまでは、1字も現さない */
export const RIDDLE_OPEN_RATIO = SEAL_THRESHOLDS.shu;
/** 最後の1字のほかは、ここまでにすべて現せるようにする */
const RIDDLE_FULL_RATIO = 0.95;

/** 読点。字として数えず、1字でも読めたら一緒に見せる */
const COMMA = '、';

export type RiddleSlot = {
  readonly char: string;
  readonly readable: boolean;
};

/**
 * いまの塗りで読めてよい字の数の上限。塗りが進むほど、1字ずつ増える。
 * 上限が無いと、短い控えでは50%を超えてすぐに出つくし、写し終えるまでが平坦に戻ってしまうため。
 */
export const limitReadable = (board: Board, solution: Grid, riddleOrder: string): number => {
  const total = [...riddleOrder].length;
  const ratio = computePlacedRatio(board, solution);
  if (total === 0 || ratio <= RIDDLE_OPEN_RATIO) return 0;
  const step = (RIDDLE_FULL_RATIO - RIDDLE_OPEN_RATIO) / total;
  return Math.min(total, 1 + Math.floor((ratio - RIDDLE_OPEN_RATIO) / step));
};

/** 並びの先頭から count 字を現したときの、読める字の位置。同じ字は左から現す */
const findReadablePositions = (chars: ReadonlyArray<string>, riddleOrder: string, count: number): ReadonlyArray<number> =>
  [...riddleOrder].slice(0, count).reduce<ReadonlyArray<number>>((positions, char) => {
    const position = chars.findIndex((candidate, index) => candidate === char && !positions.includes(index));
    return position < 0 ? positions : [...positions, position];
  }, []);

/** 控えの続きを1字ずつに分け、読めるかどうかを付ける */
export const listRiddleSlots = (riddle: string, riddleOrder: string, count: number): ReadonlyArray<RiddleSlot> => {
  const chars = [...riddle];
  const positions = findReadablePositions(chars, riddleOrder, count);
  return chars.map((char, index) => ({
    char,
    readable: positions.includes(index) || (char === COMMA && positions.length > 0),
  }));
};

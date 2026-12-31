/**
 * 大広間のドメインロジック
 * 迷路の中央に 6×6 セルの部屋を開け、中央に像を置く。像のまわりを回れるので、追われたときの逃げ道になる
 */
import type { Hall } from '../types';

/** 像など、壁ではないが通れないセル。通れるかの判定（=== 0）では壁と同じに扱われる */
export const PROP_CELL = 2;

/** 広間の一辺（論理迷路のセル） */
const HALL_LOGICAL_SIZE = 3;

/**
 * 論理迷路で広間が始まる位置（縦横とも同じ）。
 * 迷路生成は奇数の位置を必ず通路にするので、奇数から始めれば広間は必ず通路につながる
 */
export const hallOrigin = (logicalSize: number): number => {
  const middle = Math.floor((logicalSize - HALL_LOGICAL_SIZE) / 2);
  return middle % 2 === 1 ? middle : middle - 1;
};

/** 拡大済みの迷路に広間を開けた、新しい迷路を返す */
export const carveHall = (
  maze: number[][],
  logicalSize: number,
  scale: number
): { maze: number[][]; hall: Hall } => {
  const origin = hallOrigin(logicalSize) * scale;
  const hall = { x: origin, y: origin, size: HALL_LOGICAL_SIZE * scale };
  const statueFrom = origin + hall.size / 2 - 1;
  const isStatue = (v: number) => v === statueFrom || v === statueFrom + 1;
  const carved = maze.map((row, y) =>
    row.map((cell, x) => {
      if (!isInHall(hall, x, y)) return cell;
      return isStatue(x) && isStatue(y) ? PROP_CELL : 0;
    })
  );
  return { maze: carved, hall };
};

/** 広間の中か */
export const isInHall = (hall: Hall, x: number, y: number): boolean =>
  x >= hall.x && x < hall.x + hall.size && y >= hall.y && y < hall.y + hall.size;

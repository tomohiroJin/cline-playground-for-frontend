/**
 * 隠れ場所のドメインロジック
 * 隠れられるのは迷路の隅に置かれた決まった場所だけ。配置の選び方と、中にいるかの判定を扱う
 */
import type { Entity } from '../types';
import { GAME_BALANCE } from '../constants';
import { distance } from '../../../../shared/utils/math-utils';
import { mazeService } from './maze-service';

/** 縦横それぞれに壁が接するセル（隅）か。通路の真ん中を隠れ場所にしないために使う */
export const isCornerCell = (maze: number[][], { x, y }: Entity): boolean => {
  const isWall = (cx: number, cy: number) => !mazeService.isWalkable(maze, cx, cy);
  return (isWall(x - 1, y) || isWall(x + 1, y)) && (isWall(x, y - 1) || isWall(x, y + 1));
};

/**
 * 候補のうち隅のセルから、互いに離れるように count 個を選び、セルの中心を返す。
 * 最初の1個は候補の先頭の隅、以降は選んだ場所から最も遠い隅を順に取る（乱数は使わない）
 */
export const chooseHideSpots = (
  maze: number[][],
  candidates: readonly Entity[],
  count: number
): Entity[] => {
  const corners = candidates.filter(c => isCornerCell(maze, c));
  const chosen: Entity[] = [];
  const gapToChosen = (c: Entity) => Math.min(...chosen.map(s => distance(c.x, c.y, s.x, s.y)));

  while (chosen.length < Math.min(count, corners.length)) {
    chosen.push(corners.reduce((best, c) => (gapToChosen(c) > gapToChosen(best) ? c : best)));
  }
  return chosen.map(({ x, y }) => ({ x: x + 0.5, y: y + 0.5 }));
};

/** 隠れ場所の中にいるか */
export const isInHideSpot = (spots: readonly Entity[], x: number, y: number): boolean =>
  spots.some(s => distance(s.x, s.y, x, y) <= GAME_BALANCE.hiding.SPOT_RADIUS);

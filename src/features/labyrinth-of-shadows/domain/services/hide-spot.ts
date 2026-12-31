/**
 * 隠れ場所のドメインロジック
 * 隠れられるのは迷路の隅に置かれた決まった場所だけ。配置の選び方と、中にいるかの判定を扱う
 */
import type { Entity } from '../types';
import { GAME_BALANCE } from '../constants';
import { distance } from '../../../../shared/utils/math-utils';
import { mazeService } from './maze-service';
import { walkingDistances } from './pathfinding';

/** 縦横それぞれに壁が接するセル（隅）か。通路の真ん中を隠れ場所にしないために使う */
export const isCornerCell = (maze: number[][], { x, y }: Entity): boolean => {
  const isWall = (cx: number, cy: number) => !mazeService.isWalkable(maze, cx, cy);
  return (isWall(x - 1, y) || isWall(x + 1, y)) && (isWall(x, y - 1) || isWall(x, y + 1));
};

/**
 * 鍵1つにつき、近くの隅を1つ選ぶ。
 * 近すぎると、鍵を捜しに来た敵に触れられるので少し離す。鍵より手前（開始地点に近い側）を選ぶと、
 * 敵を鍵の方へやり過ごしてから、後ろを抜けて出られる
 */
const chooseSpotNearKey = (
  maze: number[][],
  corners: readonly Entity[],
  key: Entity,
  start: Entity
): Entity | undefined => {
  const { MIN_KEY_DISTANCE, MAX_KEY_DISTANCE } = GAME_BALANCE.hiding;
  const fromKey = walkingDistances(maze, key.x, key.y);
  const fromStart = walkingDistances(maze, start.x, start.y);
  /** 望ましい距離から外れた分。範囲の中なら 0 */
  const misfit = ({ x, y }: Entity) =>
    Math.max(MIN_KEY_DISTANCE - fromKey[y][x], fromKey[y][x] - MAX_KEY_DISTANCE, 0);
  const isBetter = (a: Entity, b: Entity) =>
    misfit(a) !== misfit(b) ? misfit(a) < misfit(b) : fromStart[a.y][a.x] < fromStart[b.y][b.x];
  return corners.reduce<Entity | undefined>((best, c) => (!best || isBetter(c, best) ? c : best), undefined);
};

/**
 * limit セル以内に、ほかの隅が2つあるかを答える関数を返す。隅の候補は candidates から選ぶ。
 * すぐ隣の隅は、隠れ場所に向かないので数えない。2つ求めるのは、片方をほかの鍵が使っても残るようにするため
 */
export const findCellsNearCorner = (
  maze: number[][],
  candidates: readonly Entity[],
  limit: number
): ((cell: Entity) => boolean) => {
  const walks = candidates.filter(c => isCornerCell(maze, c)).map(c => walkingDistances(maze, c.x, c.y));
  return ({ x, y }) => walks.filter(steps => steps[y][x] >= GAME_BALANCE.hiding.MIN_KEY_DISTANCE && steps[y][x] <= limit).length >= 2;
};

/** 隠れ場所を選ぶ材料。鍵と開始地点はセルの座標 */
export interface HideSpotPlan {
  readonly maze: number[][];
  readonly candidates: readonly Entity[];
  readonly count: number;
  readonly keys: readonly Entity[];
  readonly start: Entity;
}

/**
 * 候補のうち隅のセルから count 個を選び、セルの中心を返す。
 * 先に鍵1つにつき近くの1つを置き、残りは選んだ場所から最も遠い隅を順に取る（乱数は使わない）
 */
export const chooseHideSpots = ({ maze, candidates, count, keys, start }: HideSpotPlan): Entity[] => {
  const allCorners = candidates.filter(c => isCornerCell(maze, c));
  // どの鍵のすぐ隣にも置かない。鍵を捜しに来た影に、隠れたまま触れられるため
  const keySteps = keys.map(key => walkingDistances(maze, key.x, key.y));
  const apart = allCorners.filter(c => keySteps.every(steps => steps[c.y][c.x] >= GAME_BALANCE.hiding.MIN_KEY_DISTANCE));
  const corners = apart.length >= count ? apart : allCorners;
  const nearKeys = keys.flatMap((key, i) => {
    const spot = chooseSpotNearKey(maze, corners, key, start);
    // 離すと遠すぎるときは、歩いて間に合うほうを優先する
    const isReachable = spot && keySteps[i][spot.y][spot.x] <= GAME_BALANCE.hiding.REACH_LIMIT;
    return (isReachable ? spot : chooseSpotNearKey(maze, allCorners, key, start)) ?? [];
  });
  const chosen = [...new Set(nearKeys)].slice(0, count);
  const gapToChosen = (c: Entity) => Math.min(...chosen.map(s => distance(c.x, c.y, s.x, s.y)));

  while (chosen.length < Math.min(count, corners.length)) {
    chosen.push(corners.reduce((best, c) => (gapToChosen(c) > gapToChosen(best) ? c : best)));
  }
  return chosen.map(({ x, y }) => ({ x: x + 0.5, y: y + 0.5 }));
};

/**
 * 隠れ場所とその隣を壁とみなした迷路。見失った敵が、隠れている人を偶然踏まないように歩くために使う。
 * 隠れ場所は2セル幅の通路の隅にあるので、斜め向かいのセルを通って先へ進める
 */
export const blockHideSpots = (maze: number[][], spots: readonly Entity[]): number[][] => {
  const blocked = maze.map(row => [...row]);
  spots.forEach(spot => {
    const [x, y] = [Math.floor(spot.x), Math.floor(spot.y)];
    [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].forEach(([cx, cy]) => { blocked[cy][cx] = 1; });
  });
  return blocked;
};

/** 隠れ場所の中にいるか */
export const isInHideSpot = (spots: readonly Entity[], x: number, y: number): boolean =>
  spots.some(s => distance(s.x, s.y, x, y) <= GAME_BALANCE.hiding.SPOT_RADIUS);

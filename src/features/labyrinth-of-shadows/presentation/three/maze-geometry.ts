/**
 * 迷路の壁・床・天井の形を作る純粋モジュール。three.js には触れず、配列だけを返す。
 *
 * - 通路から見える面だけを作る（箱を並べると、見えない面の方が多くなる）
 * - UV は世界の座標から決める。セルごとに同じ模様が並ばない
 * - 隅の暗がりを頂点の色に焼き込む。毎フレームの計算なしで、物の境目が締まって見える
 */
import type { Hall } from '../../domain/types';
import { isInHall } from '../../domain/services/hall';

export interface SurfaceGeometry {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly colors: Float32Array;
  readonly indices: Uint32Array;
  readonly faceCount: number;
}

export const CEILING_HEIGHT = { corridor: 3, hall: 9 } as const;

/** 石の模様1枚が覆う長さ（セル） */
const TILE = 2;
/** 隅の暗がりの、いちばん暗い所の明るさと、広がる幅（セル） */
const CORNER_SHADE = 0.32;
const SHADE_WIDTH = 0.6;

const isOpen = (maze: number[][], x: number, y: number): boolean => {
  const cell = maze[y]?.[x];
  return cell !== undefined && cell !== 1;
};

/** 隅からの距離で決まる明るさ。0 で最も暗く、SHADE_WIDTH 以上で 1 */
const shadeByDistance = (d: number): number => {
  const t = Math.min(1, Math.max(0, d / SHADE_WIDTH));
  return CORNER_SHADE + (1 - CORNER_SHADE) * t * (2 - t);
};

type Vec3 = readonly [number, number, number];

/** 格子状に分けた四角い面を集める */
const createCollector = () => {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let faceCount = 0;

  /** us×vs の格子の面を1枚足す。point が位置を、shade が明るさを、uv が模様の座標を答える */
  const add = (
    us: readonly number[],
    vs: readonly number[],
    normal: Vec3,
    at: (u: number, v: number) => { point: Vec3; uv: readonly [number, number]; shade: number },
    flip: boolean
  ) => {
    const base = positions.length / 3;
    vs.forEach(v => us.forEach(u => {
      const { point, uv, shade } = at(u, v);
      positions.push(...point);
      normals.push(...normal);
      uvs.push(...uv);
      colors.push(shade, shade, shade);
    }));
    for (let j = 0; j < vs.length - 1; j++) {
      for (let i = 0; i < us.length - 1; i++) {
        const a = base + j * us.length + i;
        const [b, c, d] = [a + 1, a + us.length, a + us.length + 1];
        indices.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    }
    faceCount++;
  };

  const finish = (): SurfaceGeometry => ({
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
    faceCount,
  });
  return { add, finish };
};

const forEachOpenCell = (maze: number[][], visit: (x: number, y: number) => void) =>
  maze.forEach((row, y) => row.forEach((_, x) => { if (isOpen(maze, x, y)) visit(x, y); }));

const ceilingAt = (hall: Hall | undefined, x: number, y: number): number =>
  hall && isInHall(hall, x, y) ? CEILING_HEIGHT.hall : CEILING_HEIGHT.corridor;

const ACROSS = [0, 0.3, 0.7, 1];

/** 通路のセルごとに、壁に面した側へ面を1枚ずつ作る */
export const buildWallGeometry = (maze: number[][], hall?: Hall): SurfaceGeometry => {
  const { add, finish } = createCollector();
  forEachOpenCell(maze, (x, y) => {
    const top = ceilingAt(hall, x, y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // 広間から見た通路の入口の上は、天井の高さの差だけ壁になる
      const neighborTop = isOpen(maze, x + dx, y + dy) ? ceilingAt(hall, x + dx, y + dy) : 0;
      if (neighborTop >= top) continue;
      const along = dx !== 0 ? y : x;
      // 面の両端が内側の角（隣も壁）なら暗くする
      const isCorner = (step: number) => !isOpen(maze, x + (dx !== 0 ? 0 : step), y + (dx !== 0 ? step : 0));
      const [startDark, endDark] = [isCorner(-1), isCorner(1)];
      const heights = [neighborTop, neighborTop + 0.35, neighborTop + 0.9, top - 0.6, top];
      const plane = (dx !== 0 ? x : y) + (dx + dy > 0 ? 1 : 0);
      add(ACROSS, heights, [-dx, 0, -dy], (u, h) => {
        const fromFloor = neighborTop === 0 ? shadeByDistance(h * 0.9) : 1;
        const fromCeiling = shadeByDistance((top - h) * 0.9);
        const fromSides = Math.min(startDark ? shadeByDistance(u) : 1, endDark ? shadeByDistance(1 - u) : 1);
        return {
          point: dx !== 0 ? [plane, h, along + u] : [along + u, h, plane],
          uv: [(along + u) / TILE + (dx !== 0 ? 0.37 : 0), h / TILE],
          shade: fromFloor * fromCeiling * fromSides,
        };
      }, dx < 0 || dy > 0);
    }
  });
  return finish();
};

/** 点から最も近い壁までの距離。隣のセルまでを調べる */
const distanceToWall = (maze: number[][], px: number, py: number, cx: number, cy: number): number => {
  let nearest: number = SHADE_WIDTH;
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (isOpen(maze, x, y) && maze[y][x] === 0) continue;
      const dx = Math.max(x - px, 0, px - (x + 1));
      const dy = Math.max(y - py, 0, py - (y + 1));
      nearest = Math.min(nearest, Math.hypot(dx, dy));
    }
  }
  return nearest;
};

const QUARTERS = [0, 0.25, 0.5, 0.75, 1];

/** 床か天井。height がセルごとの高さを、up が向きを決める */
const buildFlat = (maze: number[][], height: (x: number, y: number) => number, up: boolean): SurfaceGeometry => {
  const { add, finish } = createCollector();
  forEachOpenCell(maze, (x, y) => {
    const level = height(x, y);
    add(QUARTERS, QUARTERS, [0, up ? 1 : -1, 0], (u, v) => ({
      point: [x + u, level, y + v],
      uv: [(x + u) / TILE, (y + v) / TILE],
      shade: shadeByDistance(distanceToWall(maze, x + u, y + v, x, y)),
    }), up);
  });
  return finish();
};

export const buildFloorGeometry = (maze: number[][]): SurfaceGeometry => buildFlat(maze, () => 0, true);

export const buildCeilingGeometry = (maze: number[][], hall?: Hall): SurfaceGeometry =>
  buildFlat(maze, (x, y) => ceilingAt(hall, x, y), false);

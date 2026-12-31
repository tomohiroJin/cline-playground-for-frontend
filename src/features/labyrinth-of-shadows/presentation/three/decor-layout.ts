/**
 * 柱・松明・瓦礫など、遊びに影響しない飾りの配置を決める純粋モジュール。
 * 迷路の形だけから決めるので、ゲームの乱数を使わず、同じ迷宮なら同じ配置になる
 */
import type { GameState } from '../../domain/types';
import { isInHall } from '../../domain/services/hall';
import { wallSides } from '../../domain/services/wall-side';
import { mulberry32 } from './textures/stone-texture';

/** 壁に付く物。nx・nz は壁から通路への向き */
export interface WallMount {
  readonly x: number;
  readonly z: number;
  readonly nx: number;
  readonly nz: number;
}

/** 床や天井に置く物 */
export interface Placed {
  readonly x: number;
  readonly z: number;
  readonly angle: number;
  readonly scale: number;
}

export interface DecorPlan {
  readonly torches: readonly WallMount[];
  /** 壁に付く角柱 */
  readonly pilasters: readonly WallMount[];
  /** 通路へ出っ張った壁の角。wx・wz は角から壁への向き */
  readonly corners: readonly { readonly x: number; readonly z: number; readonly wx: number; readonly wz: number }[];
  /** 通路をまたぐ梁。along は梁の伸びる向き */
  readonly beams: readonly { readonly x: number; readonly z: number; readonly along: 'x' | 'z' }[];
  readonly rubble: readonly Placed[];
  readonly bones: readonly Placed[];
  readonly chains: readonly Placed[];
}

const TORCH_GAP = 5;
const PILASTER_GAP = 1.9;
const BEAM_GAP = 2.9;

const keepApart = <T extends { x: number; z: number }>(all: readonly T[], gap: number): T[] =>
  all.reduce<T[]>((kept, c) => (kept.every(k => Math.hypot(k.x - c.x, k.z - c.z) > gap) ? [...kept, c] : kept), []);

const DIAGONALS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

/** まわりの4セルのうち1つだけが壁の点を、出っ張った角とみなす */
const findCorners = (maze: number[][]): DecorPlan['corners'] =>
  maze.slice(1).flatMap((row, j) => row.slice(1).flatMap((_, i) => {
    const [x, z] = [i + 1, j + 1];
    const walls = DIAGONALS.filter(([dx, dz]) => maze[z + Math.min(dz, 0)][x + Math.min(dx, 0)] === 1);
    return walls.length === 1 ? [{ x, z, wx: walls[0][0], wz: walls[0][1] }] : [];
  }));

export type DecorSource = Pick<GameState, 'maze' | 'hall' | 'items' | 'hideSpots' | 'exit' | 'notes'>;

export const planDecor = (g: DecorSource): DecorPlan => {
  const { maze, hall } = g;
  const rand = mulberry32(maze.flat().reduce((hash, c) => (Math.imul(hash, 31) + c + 7) | 0, 17));
  const taken = new Set([...g.items, ...g.hideSpots, g.exit, ...g.notes].map(p => `${Math.floor(p.x)},${Math.floor(p.y)}`));
  const isFree = (x: number, y: number) => !taken.has(`${x},${y}`);
  const inHall = (x: number, y: number) => !!hall && isInHall(hall, x, y);

  const cells = maze.flatMap((row, y) => row.flatMap((c, x) => (c === 0 ? [{ x, y, order: rand() }] : [])))
    .sort((a, b) => a.order - b.order);
  const mounts = cells.filter(c => isFree(c.x, c.y)).flatMap(c =>
    wallSides(maze, c).map(({ dx, dy }) => ({
      x: c.x + 0.5 + dx * 0.5, z: c.y + 0.5 + dy * 0.5, nx: -dx, nz: -dy, cell: c, dx, dy,
    }))
  );
  const strip = ({ x, z, nx, nz }: WallMount): WallMount => ({ x, z, nx, nz });
  const torches = keepApart(mounts, TORCH_GAP);

  // 角柱は、面の端（セルの境目）に寄せて、壁の継ぎ目を隠す
  const pilasters = keepApart(
    mounts.map(m => ({ ...m, x: m.x + (m.dy !== 0 ? 0.5 : 0), z: m.z + (m.dx !== 0 ? 0.5 : 0) }))
      .filter(m => maze[Math.floor(m.z + m.dy * 0.5 - (m.dx !== 0 ? 0.01 : 0))]?.[Math.floor(m.x + m.dx * 0.5 - (m.dy !== 0 ? 0.01 : 0))] === 1
        && maze[Math.floor(m.z + m.dy * 0.5 + (m.dx !== 0 ? 0.01 : 0))]?.[Math.floor(m.x + m.dx * 0.5 + (m.dy !== 0 ? 0.01 : 0))] === 1
        && torches.every(t => Math.hypot(t.x - m.x, t.z - m.z) > 0.8)),
    PILASTER_GAP
  );

  // 2セル幅の通路の、向かい合う壁の間に梁を渡す
  const isWall = (x: number, y: number) => maze[y]?.[x] === 1;
  const spans = cells.filter(c => !inHall(c.x, c.y)).flatMap(({ x, y }) => {
    const found: { x: number; z: number; along: 'x' | 'z' }[] = [];
    if (isWall(x - 1, y) && maze[y][x + 1] === 0 && isWall(x + 2, y)) found.push({ x: x + 1, z: y + 0.5, along: 'x' });
    if (isWall(x, y - 1) && maze[y + 1]?.[x] === 0 && isWall(x, y + 2)) found.push({ x: x + 0.5, z: y + 1, along: 'z' });
    return found;
  });

  /** 壁際に少しはみ出して置く */
  const atWallFoot = (chance: number, scale: readonly [number, number]): Placed[] =>
    mounts.filter(() => rand() < chance).map(m => ({
      x: m.x + m.nx * 0.14 + (m.dy !== 0 ? (rand() - 0.5) * 0.6 : 0),
      z: m.z + m.nz * 0.14 + (m.dx !== 0 ? (rand() - 0.5) * 0.6 : 0),
      angle: rand() * Math.PI * 2,
      scale: scale[0] + rand() * (scale[1] - scale[0]),
    }));

  const beams = keepApart(spans, BEAM_GAP);
  return {
    torches: torches.map(strip),
    pilasters: pilasters.map(strip),
    corners: findCorners(maze),
    beams,
    rubble: atWallFoot(0.7, [0.4, 1.1]),
    bones: atWallFoot(0.07, [0.8, 1.1]),
    chains: beams.filter(() => rand() < 0.45).map(b => ({
      x: b.x + (b.along === 'x' ? rand() - 0.5 : 0), z: b.z + (b.along === 'z' ? rand() - 0.5 : 0),
      angle: rand() * Math.PI, scale: 0.6 + rand() * 0.5,
    })),
  };
};

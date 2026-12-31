/**
 * 地形に置く飾り
 *
 * 壁の灯りと光る紋様、床の瓦礫や骨。どこに何を置くかは座標のハッシュで決め、遊びには影響しない。
 */
import type { GameMap } from '../../domain/types/world';
import { TileType } from '../../domain/types/world';
import type { SpriteDefinition } from './sprite-data';
import { hashTileCoord } from './tile-variation';

export const WallDecor = { TORCH: 'torch', RUNE: 'rune' } as const;
export type WallDecorValue = (typeof WallDecor)[keyof typeof WallDecor];

/** 灯りの間隔（マス）。壁沿いに規則的に並ぶと、道の続きが読める */
const TORCH_INTERVAL = 6;
const RUNE_RATE = 0.12;
const FLOOR_DECOR_RATE = 0.07;

const isWallTile = (map: GameMap, x: number, y: number): boolean => {
  const tile = map[y]?.[x];
  return tile === undefined || tile === TileType.WALL;
};

/** 壁の正面が見えるマスか（下が床の壁） */
export const isWallFace = (map: GameMap, x: number, y: number): boolean =>
  map[y]?.[x] === TileType.WALL && !isWallTile(map, x, y + 1);

const rate = (x: number, y: number, salt: number): number => (hashTileCoord(x + salt, y + salt * 3) % 1000) / 1000;

export const getWallDecor = (map: GameMap, x: number, y: number): WallDecorValue | undefined => {
  if (!isWallFace(map, x, y)) return undefined;
  // 角には置かない
  if (!isWallFace(map, x - 1, y) || !isWallFace(map, x + 1, y)) return undefined;
  if ((x + (hashTileCoord(y, 7) % TORCH_INTERVAL)) % TORCH_INTERVAL === 0) return WallDecor.TORCH;
  return rate(x, y, 5) < RUNE_RATE ? WallDecor.RUNE : undefined;
};

/** 床の飾りの番号（無ければ undefined） */
export const getFloorDecorIndex = (map: GameMap, x: number, y: number, count: number): number | undefined => {
  if (map[y]?.[x] !== TileType.FLOOR) return undefined;
  return rate(x, y, 11) < FLOOR_DECOR_RATE ? hashTileCoord(y + 3, x + 9) % count : undefined;
};

const PALETTE_KEYS = '.123456789';

/** 文字の並びからスプライトを作る（. は透明） */
const fromRows = (rows: readonly string[], palette: readonly string[]): SpriteDefinition => ({
  width: rows[0].length,
  height: rows.length,
  palette: ['', ...palette],
  pixels: rows.map(row => [...row].map(key => PALETTE_KEYS.indexOf(key))),
});

/** 壁の灯りの受け皿（炎は描画のたびに動かす） */
export const TORCH_BRACKET_SPRITE = fromRows([
  '..........',
  '.12333321.',
  '..122221..',
  '...1221...',
  '....11....',
  '...1221...',
  '....11....',
], ['#17120f', '#4a3a2c', '#8a7350']);

/** 光る紋様（色は層ごとに乗せる。1 が弱い光、2 が強い光） */
export const RUNE_ROWS: readonly (readonly string[])[] = [
  ['...22...', '..1..1..', '.2.22.2.', '.2.22.2.', '..1..1..', '...22...', '...11...', '.111111.'],
  ['.2....2.', '.2.11.2.', '.2.22.2.', '..2222..', '...22...', '.1.22.1.', '.111111.', '........'],
  ['..2222..', '.2....2.', '...22...', '.2.22.2.', '.2....2.', '..2222..', '...11...', '...11...'],
];

const STONE = ['#1d1916', '#4c443c', '#75695c', '#a2927d'];
const BONE = ['#241d17', '#7c705c', '#b8a988', '#e4d8ba'];

export const FLOOR_DECOR_SPRITES: readonly SpriteDefinition[] = [
  fromRows([
    '..................', '.....11...........', '....1431......11..', '...143221....1431.',
    '...1322211..143221', '..11222111..122221', '.143111......1111.', '.12211............', '..11......11......', '.........1321.....', '..........11......',
  ], STONE),
  fromRows([
    '....1111........', '...143331.......', '..14333321......', '..13133131......', '..13333321..11..', '...131321..1431.',
    '...12121..1321..', '...1111..1321...', '........1321.11.', '.......143111431', '........11..111.',
  ], BONE),
  fromRows([
    '......111.......', '....113321......', '..1143322211....', '.143322221321...', '.1322211..1221..', '..111......11...', '.........1......', '...11...131.....', '..1321...1......', '...11...........',
  ], STONE),
  fromRows([
    '..11..........', '.1431111111...', '..132222223111', '..1311111.1431', '.1431......11.', '..11..........',
  ], BONE),
];

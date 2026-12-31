/**
 * 地形の模様と飾りのテスト
 */
import { TileType } from '../../domain/types/world';
import type { GameMap } from '../../domain/types/world';
import type { StageNumber } from '../../domain/types/stage';
import { FLOOR_DECOR_SPRITES, getFloorDecorIndex, getWallDecor, isWallFace, RUNE_ROWS, TORCH_BRACKET_SPRITE, WallDecor } from './terrain-decor';
import { getTerrainTheme, paintFloor, paintWallCap, paintWallFace } from './terrain-texture';
import type { Texture } from './terrain-texture';

const STAGES: readonly StageNumber[] = [1, 2, 3, 4, 5];

const averageLight = ({ data }: Texture): number => {
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
  return sum / (data.length / 4) / 3;
};

describe('地形の模様', () => {
  it.each(STAGES)('第%i層: 透けた所がなく、天面が床と壁の正面よりはっきり暗い', stage => {
    const theme = getTerrainTheme(stage);
    const floor = paintFloor(theme);
    const face = paintWallFace(theme);
    const cap = paintWallCap(theme);
    for (const { data, width, height } of [floor, face, cap]) {
      expect(data).toHaveLength(width * height * 4);
      expect(data.every((value, index) => index % 4 !== 3 || value === 255)).toBe(true);
    }
    expect(averageLight(cap) * 1.8).toBeLessThan(averageLight(floor));
    expect(averageLight(cap) * 1.8).toBeLessThan(averageLight(face));
  });

  it('同じ層は何度作っても同じ模様になり、層が違えば変わる', () => {
    expect(paintFloor(getTerrainTheme(1)).data).toEqual(paintFloor(getTerrainTheme(1)).data);
    expect(paintFloor(getTerrainTheme(1)).data).not.toEqual(paintFloor(getTerrainTheme(3)).data);
  });
});

describe('地形の飾り', () => {
  // 上2段が壁、下2段が床の、横に長い通路
  const corridor: GameMap = [TileType.WALL, TileType.WALL, TileType.FLOOR, TileType.FLOOR]
    .map(tile => new Array<GameMap[number][number]>(40).fill(tile));

  it('下が床の壁だけを正面として扱う', () => {
    expect(isWallFace(corridor, 5, 1)).toBe(true);
    expect(isWallFace(corridor, 5, 0)).toBe(false);
    expect(isWallFace(corridor, 5, 2)).toBe(false);
  });

  it('松明は壁の正面に、等間隔で並ぶ', () => {
    const torches = corridor[1].map((_, x) => x).filter(x => getWallDecor(corridor, x, 1) === WallDecor.TORCH);
    expect(torches.length).toBeGreaterThanOrEqual(5);
    expect(new Set(torches.slice(1).map((x, i) => x - torches[i]))).toEqual(new Set([6]));
    expect(corridor[0].some((_, x) => getWallDecor(corridor, x, 0))).toBe(false);
  });

  it('床の飾りは床にだけ、まばらに置く', () => {
    const room: GameMap = Array.from({ length: 40 }, () => new Array<GameMap[number][number]>(40).fill(TileType.FLOOR));
    const count = room.flatMap((row, y) => row.map((_, x) => getFloorDecorIndex(room, x, y, 4))).filter(index => index !== undefined).length;
    expect(count / 1600).toBeGreaterThan(0.03);
    expect(count / 1600).toBeLessThan(0.12);
    expect(getFloorDecorIndex([[TileType.GOAL]], 0, 0, 4)).toBeUndefined();
  });

  it('飾りの絵は、どの行も同じ幅で、色の番号が範囲に収まる', () => {
    for (const sprite of [...FLOOR_DECOR_SPRITES, TORCH_BRACKET_SPRITE]) {
      for (const row of sprite.pixels) {
        expect(row).toHaveLength(sprite.width);
        expect(row.every(color => color >= 0 && color < sprite.palette.length)).toBe(true);
      }
    }
    for (const rows of RUNE_ROWS) expect(new Set(rows.map(row => row.length))).toEqual(new Set([8]));
  });
});

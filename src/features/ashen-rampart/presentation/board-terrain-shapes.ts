/**
 * 灰燼の城壁 - 盤面の地面の形（純粋。見た目の作り直し・設計書 2026-12-04 §6）
 *
 * BoardTerrain が描く形（道の折れ線・高台・ぬかるみ・砦の位置）を地図から求める。
 * 座標は 1マス = TERRAIN_CELL_UNIT の SVG の単位（viewBox は width*100 × height*100）。
 */
import type { CellPos, StageMap } from '../domain/board/stage-map';
import { fortressCell, laneOf } from '../domain/board/stage-map';

/** 1マスの SVG 上の大きさ */
export const TERRAIN_CELL_UNIT = 100;

export interface TerrainShapes {
  /** レーンごとの道。points は各マスの中心を結ぶ SVG の点列（"x,y x,y …"） */
  roads: { lane: number; points: string }[];
  high: CellPos[];
  mud: CellPos[];
  fort: CellPos;
}

const centerOf = (pos: CellPos): string =>
  `${pos.x * TERRAIN_CELL_UNIT + TERRAIN_CELL_UNIT / 2},${pos.y * TERRAIN_CELL_UNIT + TERRAIN_CELL_UNIT / 2}`;

/** 地図から地面の形を求める。各レーンの最後はすでに砦なので、砦の点は足さない */
export const terrainShapesOf = (map: StageMap): TerrainShapes => {
  const fort = fortressCell(map);
  // 契約: 地図は少なくとも1本のレーンを持ち、その終端が砦（stage-map.ts）
  if (fort === undefined) {
    throw new Error(`砦の無い地図は描けません: ${map.id}`);
  }
  return {
    roads: map.lanes.map((_lane, lane) => ({ lane, points: laneOf(map, lane).map(centerOf).join(' ') })),
    high: [...(map.highGround ?? [])],
    mud: [...(map.slowCells ?? [])],
    fort,
  };
};

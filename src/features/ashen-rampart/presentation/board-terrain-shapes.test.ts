/**
 * 盤面の地面の形（見た目の作り直し・設計書 2026-12-04 §6）
 */
import { PLAINS_MAP } from '../domain/board/stage-map';
import { TERRAIN_CELL_UNIT, terrainShapesOf } from './board-terrain-shapes';

/** 点列の最後の点（"x,y"） */
const lastPointOf = (points: string): string | undefined => points.trim().split(/\s+/).pop();

describe('terrainShapesOf', () => {
  it('平原では道がレーンの数（2本）だけ、レーン番号の順に並ぶ', () => {
    const { roads } = terrainShapesOf(PLAINS_MAP);

    expect(roads.map((road) => road.lane)).toEqual([0, 1]);
  });

  it('道の点列は各マスの中心を結び、最後は砦の中心', () => {
    const { roads } = terrainShapesOf(PLAINS_MAP);
    const fortCenter = `${8 * TERRAIN_CELL_UNIT + TERRAIN_CELL_UNIT / 2},${3 * TERRAIN_CELL_UNIT + TERRAIN_CELL_UNIT / 2}`;

    expect(roads.map((road) => lastPointOf(road.points))).toEqual([fortCenter, fortCenter]);
    expect(roads[0]?.points.split(' ')[0]).toBe(`${TERRAIN_CELL_UNIT / 2},${2 * TERRAIN_CELL_UNIT + TERRAIN_CELL_UNIT / 2}`);
    // 北レーンは10マス（砦を足し直さない）
    expect(roads[0]?.points.split(' ')).toHaveLength(10);
  });

  it('高台・滞留・砦は地図どおり', () => {
    const shapes = terrainShapesOf(PLAINS_MAP);

    expect(shapes.high).toEqual([{ x: 2, y: 3 }, { x: 6, y: 3 }]);
    expect(shapes.mud).toEqual([{ x: 4, y: 5 }, { x: 5, y: 5 }]);
    expect(shapes.fort).toEqual({ x: 8, y: 3 });
  });
});

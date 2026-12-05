import {
  ASH_HILL_MAP,
  CASTLE_TOWN_MAP,
  DRY_CREEK_MAP,
  NARROWS_MAP,
  QUARRY_MAP,
  RAVEN_VALLEY_MAP,
  STAGE_MAPS,
} from './stage-maps';
import { allPathCells, isPathCell, type CellPos, type StageMap } from './stage-map';

/** [x, y] の組の列を CellPos の列にする（期待値を短く書くため） */
const cells = (pairs: ReadonlyArray<readonly [number, number]>): CellPos[] =>
  pairs.map(([x, y]) => ({ x, y }));

const key = (c: CellPos): string => `${c.x},${c.y}`;

/**
 * 期待値は `docs/superpowers/specs/2026-12-06-ashen-rampart-iteration7-stage3-maps-draft.py` の
 * `MAPS` を手で写したもの（涸れ沢は 2026-12-06 の作り手チェックで直した版）
 */
const EXPECTED: Record<string, { lanes: CellPos[][]; highGround: CellPos[]; slowCells: CellPos[] }> = {
  narrows: {
    lanes: [cells([[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3]])],
    highGround: cells([[2, 2], [4, 4], [6, 2]]),
    slowCells: [],
  },
  'dry-creek': {
    lanes: [
      cells([[3, 0], [3, 1], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [8, 3]]),
      cells([[3, 6], [3, 5], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [8, 3]]),
    ],
    highGround: cells([[5, 3]]),
    slowCells: [],
  },
  quarry: {
    lanes: [
      cells([[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [8, 2], [8, 3]]),
      cells([[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [8, 4], [8, 3]]),
    ],
    highGround: cells([[1, 3], [3, 3], [5, 3], [3, 0], [5, 6], [2, 2], [6, 4]]),
    slowCells: [],
  },
  'raven-valley': {
    lanes: [
      cells([[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3]]),
      cells([[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [4, 4], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3]]),
    ],
    highGround: cells([[2, 3]]),
    slowCells: cells([[5, 3], [6, 3]]),
  },
  'castle-town': {
    lanes: [
      cells([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0], [8, 1], [8, 2], [8, 3]]),
      cells([[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3]]),
      cells([[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6], [8, 5], [8, 4], [8, 3]]),
    ],
    highGround: cells([[3, 2], [5, 4]]),
    slowCells: cells([[4, 3]]),
  },
  'ash-hill': {
    lanes: [
      cells([
        [0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [3, 2], [4, 2], [4, 1],
        [4, 0], [5, 0], [6, 0], [6, 1], [6, 2], [7, 2], [8, 2], [8, 3],
      ]),
      cells([
        [0, 6], [1, 6], [2, 6], [2, 5], [2, 4], [3, 4], [4, 4], [4, 5],
        [4, 6], [5, 6], [6, 6], [6, 5], [6, 4], [7, 4], [8, 4], [8, 3],
      ]),
    ],
    highGround: cells([[3, 3], [5, 3], [1, 3]]),
    slowCells: cells([[3, 2], [5, 6]]),
  },
};

describe('段階3 の6マップ（設計書 §4）', () => {
  it('6マップがステージの順（隘路・涸れ沢・石切場・鴉の谷・城下・灰の丘）に並ぶ', () => {
    expect(STAGE_MAPS).toEqual([
      NARROWS_MAP,
      DRY_CREEK_MAP,
      QUARRY_MAP,
      RAVEN_VALLEY_MAP,
      CASTLE_TOWN_MAP,
      ASH_HILL_MAP,
    ]);
    expect(STAGE_MAPS.map((m) => m.id)).toEqual([
      'narrows',
      'dry-creek',
      'quarry',
      'raven-valley',
      'castle-town',
      'ash-hill',
    ]);
    expect(STAGE_MAPS.map((m) => m.name)).toEqual(['隘路', '涸れ沢', '石切場', '鴉の谷', '城下', '灰の丘']);
  });

  it.each(STAGE_MAPS.map((m) => [m.id, m] as const))('%s の座標が案（maps-draft.py）と一致する', (id, map) => {
    const expected = EXPECTED[id];
    expect(expected).toBeDefined();
    expect(map.lanes).toEqual(expected?.lanes);
    expect(map.highGround ?? []).toEqual(expected?.highGround);
    expect(map.slowCells ?? []).toEqual(expected?.slowCells);
  });

  it('レーン名: 隘路は西だけ、城下は北・中・南、ほかは北・南', () => {
    expect(NARROWS_MAP.laneNames).toEqual(['西']);
    expect(CASTLE_TOWN_MAP.laneNames).toEqual(['北', '中', '南']);
    [DRY_CREEK_MAP, QUARRY_MAP, RAVEN_VALLEY_MAP, ASH_HILL_MAP].forEach((m) =>
      expect(m.laneNames).toEqual(['北', '南'])
    );
  });

  describe.each(STAGE_MAPS.map((m) => [m.id, m] as const))('%s の形の不変条件', (_id, map: StageMap) => {
    it('9×7', () => {
      expect(map.width).toBe(9);
      expect(map.height).toBe(7);
    });

    it('各レーンの隣り合うセルはマンハッタン距離1で、盤面の中にある', () => {
      map.lanes.forEach((lane) => {
        lane.forEach((c) => {
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.x).toBeLessThan(map.width);
          expect(c.y).toBeGreaterThanOrEqual(0);
          expect(c.y).toBeLessThan(map.height);
        });
        lane.slice(1).forEach((b, i) => {
          const a = lane[i] as CellPos;
          expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBe(1);
        });
      });
    });

    it('すべてのレーンの最後は砦 (8,3)', () => {
      map.lanes.forEach((lane) => expect(lane[lane.length - 1]).toEqual({ x: 8, y: 3 }));
    });

    it('レーンの中にセルの重複が無い', () => {
      map.lanes.forEach((lane) => expect(new Set(lane.map(key)).size).toBe(lane.length));
    });

    it('高台は道の外', () => {
      (map.highGround ?? []).forEach((c) => expect(isPathCell(map, c)).toBe(false));
    });

    it('滞留は道の上', () => {
      (map.slowCells ?? []).forEach((c) => expect(isPathCell(map, c)).toBe(true));
    });

    it('レーン名の数はレーンの数と同じ', () => {
      expect(map.laneNames).toHaveLength(map.lanes.length);
    });
  });

  it('涸れ沢の2レーンは砦 (8,3) 以外のセルを共有しない（壁1つで両方を止められない）', () => {
    const [north = [], south = []] = DRY_CREEK_MAP.lanes;
    const northKeys = new Set(north.map(key));
    const shared = south.map(key).filter((k) => northKeys.has(k));
    expect(shared).toEqual(['8,3']);
  });

  it('鴉の谷の南のレーンは共有区間 (4,3)〜(8,3) を通る（北の印の道を南の敵も進む）', () => {
    const south = (RAVEN_VALLEY_MAP.lanes[1] ?? []).map(key);
    expect(south.slice(-5)).toEqual(['4,3', '5,3', '6,3', '7,3', '8,3']);
  });

  it('城下の砦の手前のセルは 北 (8,2)・中 (7,3)・南 (8,4)', () => {
    const beforeFortress = CASTLE_TOWN_MAP.lanes.map((lane) => lane[lane.length - 2]);
    expect(beforeFortress).toEqual([
      { x: 8, y: 2 },
      { x: 7, y: 3 },
      { x: 8, y: 4 },
    ]);
  });

  it('全マップの道のセル数（重複なし）は案のとおり', () => {
    expect(STAGE_MAPS.map((m) => allPathCells(m).length)).toEqual([9, 17, 21, 17, 31, 31]);
  });
});

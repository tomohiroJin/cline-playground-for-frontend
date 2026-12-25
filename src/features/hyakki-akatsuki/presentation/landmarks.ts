/**
 * 見た目だけの目印（判定・生成・採用される盤面には関わらない）。
 *  - 亥の刻: 右端の列が大宮大路（行列はここから入る）
 *  - 子の刻: 縦1本の大路（東洞院）と、横の小路2本。盤面の外枠に、家々の格子戸
 * 道は、マスの地の濃淡で示す（道は黒の地のまま、道でない地面は漆黒の細かい点を打って沈める）。
 * どのマスも入れるので、マスの中に「入れない」と読める絵は置かない。
 */
import { BOARD_SIZE } from '../domain/position';
import type { Position } from '../domain/position';
import type { HourId } from '../domain/rules';

/** 大路（マスいっぱいの幅）か、小路（マスの半分の幅） */
export type RoadKind = 'oji' | 'koji';

type HourRoads = {
  /** 大路の列（縦） */
  readonly ojiColumns: ReadonlyArray<number>;
  /** 小路の行（横） */
  readonly kojiRows: ReadonlyArray<number>;
  /** 盤面の外枠に、格子戸の飾りを出すか */
  readonly hasLattice: boolean;
};

const HOUR_ROADS: Readonly<Partial<Record<HourId, HourRoads>>> = {
  boar: { ojiColumns: [BOARD_SIZE - 1], kojiRows: [], hasLattice: false },
  rat: { ojiColumns: [3], kojiRows: [1, 5], hasLattice: true },
};

/** その刻に、道の目印があるか（あれば、道でない地面を沈めて描く） */
export const hasRoads = (hour: HourId): boolean => HOUR_ROADS[hour] !== undefined;

/** そのマスが道なら、道の種類。大路と小路が交わるマスは大路 */
export const roadKindAt = (hour: HourId, { x, y }: Position): RoadKind | undefined => {
  const roads = HOUR_ROADS[hour];
  if (roads === undefined) return undefined;
  if (roads.ojiColumns.includes(x)) return 'oji';
  return roads.kojiRows.includes(y) ? 'koji' : undefined;
};

/** 盤面の外枠に、格子戸の飾りを出す刻か */
export const hasLattice = (hour: HourId): boolean => HOUR_ROADS[hour]?.hasLattice ?? false;

export const ROAD_NAMES: Readonly<Record<RoadKind, string>> = { oji: '大路', koji: '小路' };

/**
 * 灰燼の城壁 - 遠征の並びごとの踏破の記録（Issue #460）
 *
 * 遠征は各層から1本ずつ引くので、並びは 2×2×2 = 8 通り。踏破した並びに
 * 「その時に残った砦の体力の最高」を付け、次に挑む理由を遠征の外に残す。
 * 強さには影響しない（解放や強化は付けない）。
 */
import type { StageDefinition, StageTier } from './stage-definition';
import { stagesOfTier } from './stage-pool';

/** 並びのキー → 踏破した時に残った砦の体力の最高（最後の層の決着の時点。回復の前） */
export type RouteRecords = Readonly<Record<string, number>>;

const TIERS: readonly StageTier[] = [1, 2, 3];

export const routeKeyOf = (stages: ReadonlyArray<Pick<StageDefinition, 'id'>>): string =>
  stages.map((stage) => stage.id).join('/');

/** いまのステージで作れるすべての並び */
export const ALL_ROUTE_KEYS: readonly string[] = TIERS.reduce<StageDefinition[][]>(
  (routes, tier) => routes.flatMap((route) => stagesOfTier(tier).map((stage) => [...route, stage])),
  [[]]
).map(routeKeyOf);

/** 踏破を記録に反映する。体力は高いほうを残す */
export const withRouteCleared = (
  records: RouteRecords,
  stages: readonly StageDefinition[],
  lifeLeft: number
): RouteRecords => {
  const key = routeKeyOf(stages);
  return { ...records, [key]: Math.max(records[key] ?? 0, lifeLeft) };
};

/** 踏破した並びの数。いまのステージに無い並び（将来の入れ替えで残った記録）は数えない */
export const clearedRouteCount = (records: RouteRecords): number =>
  ALL_ROUTE_KEYS.filter((key) => records[key] !== undefined).length;

/**
 * 札を置けるマスの判定
 */
import type { CellPos, StageMap } from '../board/stage-map';
import { fortressCell, isPathCell } from '../board/stage-map';
import { placementKindOf, type CardDefinition } from '../cards/card-definition';
import type { CombatState } from './combat-state';

const samePos = (a: CellPos, b: CellPos): boolean => a.x === b.x && a.y === b.y;

/** そのセルに既に守り手・魔力炉・燠火・罠のいずれかがあるか */
const isCellOccupied = (state: CombatState, pos: CellPos): boolean =>
  state.units.some((u) => samePos(u.pos, pos)) ||
  state.reactors.some((r) => samePos(r.pos, pos)) ||
  state.embers.some((e) => samePos(e.pos, pos)) ||
  state.traps.some((t) => samePos(t.pos, pos));

/**
 * そのカードをその位置に置けるか
 *
 * UI はこれを使って「置けるマスだけをハイライト」する（設計書 §9.7）。
 * ドメインが唯一の真実を持つ。
 *
 * 引数 `state` は tick 開始時点（今 tick に処理済みの配置操作を含まない）のものを渡す前提。
 * `stepTick` は配置クールダウンにより1 tick に1回しか配置を確定しないため、
 * 同一 tick 内で2回目の判定が必要になるケースは存在しない。
 *
 * 設置マスの概念を廃止し、砦セル以外なら守り手はどこにでも置ける（Task 8）。
 * 砦は全レーンの合流点で、置けると1体で両レーンを同時に塞げてしまうため
 * 唯一の例外として禁止する。魔力炉はコスト0のため、経路に置けると
 * 無限の無料ブロッカーになる——経路外限定はその防止策
 * （反復6 で同名上限の例外は外れたが、この制約はコストが理由であり無関係）。
 */
export const canPlaceAt = (
  state: CombatState,
  card: CardDefinition,
  pos: CellPos,
  map: StageMap
): boolean => {
  const kind = placementKindOf(card);
  if (kind === 'none') return false;
  if (pos.x < 0 || pos.x >= map.width || pos.y < 0 || pos.y >= map.height) return false;
  // 砦セルは全レーンの合流点。ここに置けると1体で両レーンを塞げてしまう
  const fortress = fortressCell(map);
  if (fortress && samePos(fortress, pos)) return false;
  if (isCellOccupied(state, pos)) return false;
  const onPath = isPathCell(map, pos);
  if (kind === 'path') return onPath;
  if (kind === 'reactor') return !onPath;
  return true;
};

/** そのカードを今置けるセルの一覧（UI のハイライトと集計が使う） */
export const placeableCells = (
  state: CombatState,
  card: CardDefinition,
  map: StageMap
): CellPos[] => {
  const cells: CellPos[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const pos = { x, y };
      if (canPlaceAt(state, card, pos, map)) cells.push(pos);
    }
  }
  return cells;
};

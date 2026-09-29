/**
 * 灰燼の城壁 - 置けないセルの計算（反復7 画面の寸法・設計書 §3.5）
 *
 * 段階2 の試遊で「置けないっぽい黒い表示のみなのに普通に置けたりする」と言われた。
 * 守り手は砦以外のどこにでも置けるので、置けるセルに印を付けると盤面のほぼ全部に付き、
 * 何も区別しない。**置けないセルに印を付けて沈める**（ユーザー承認）。
 *
 * 魔力炉の配置待ち（placeCooldown）は domain の placeableCells が見ない（step-tick.ts の
 * canPlaceAt）。placeableCells は較正のシミュレーションも使うので、ここで扱う。
 */
import type { CellPos, StageMap } from '../domain/board/stage-map';

export interface PlacementMaskInput {
  map: StageMap;
  /** domain の placeableCells の値 */
  placeable: readonly CellPos[];
  /** 設置物のあるセル（台座が「埋まっている」を示すので印を付けない） */
  occupied: readonly CellPos[];
  /** 配置の要る札を選んでいる間（一時停止中は false） */
  isPlacing: boolean;
  /** 選んでいる札が魔力炉で、配置待ちの間 */
  isWaiting: boolean;
}

export interface PlacementMask {
  /** 「ここに置ける」として見せるセル（読み上げとタッチの拡張の対象） */
  visiblePlaceable: readonly CellPos[];
  /** 網目を重ねるセル */
  blocked: readonly CellPos[];
}

const keyOf = (pos: CellPos): string => `${pos.x},${pos.y}`;

export const placementMaskOf = ({ map, placeable, occupied, isPlacing, isWaiting }: PlacementMaskInput): PlacementMask => {
  if (!isPlacing) return { visiblePlaceable: [], blocked: [] };
  const visiblePlaceable = isWaiting ? [] : placeable;
  const open = new Set(visiblePlaceable.map(keyOf));
  const taken = new Set(occupied.map(keyOf));
  const blocked: CellPos[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const key = keyOf({ x, y });
      if (!open.has(key) && !taken.has(key)) blocked.push({ x, y });
    }
  }
  return { visiblePlaceable, blocked };
};

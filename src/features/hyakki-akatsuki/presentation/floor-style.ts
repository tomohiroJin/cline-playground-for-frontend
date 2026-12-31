/**
 * 盤の地の絵の上に、マスごとに重ねる層（CSS の background）。
 * 絵は場所の気分を出すだけで、遊びに関わる見分けは、いままでと同じ模様が受け持つ:
 *  - 危険なマスは、絵を漆黒で沈めてから朱の斜線を引く（斜線と地の明暗の差を、絵の無い盤面より小さくしない）
 *  - 入れないマス（塀・門・川・松）は、入れるマスより暗くして、塀の横線・川の波線・松と門の字を残す
 *  - 朝日の差すマスは、縦線に加えて、地そのものを明るくする
 */
import type { Terrain } from '../domain/hour-board';
import { BOARD_SIZE } from '../domain/position';
import type { Position } from '../domain/position';
import { COLORS } from './colors';
import { BRIDGE_ART, RIVER_ART } from './floor-art';
import type { RoadKind } from './landmarks';

export type CellGround = 'plain' | 'off-road' | RoadKind;

export type FloorCell = {
  readonly position: Position;
  readonly terrain: Terrain;
  readonly ground: CellGround;
  readonly isDanger: boolean;
  readonly isCalmed: boolean;
  readonly isSunlit: boolean;
};

/** 歌を構えているあいだの、危険の斜線の色（朱を薄くする） */
export const CALMED_SHU = `${COLORS.shu}4d`;

/** 暗い層を重ねる濃さ（0〜1） */
export const VEIL = { danger: 0.6, offRoad: 0.2, wall: 0.72, gate: 0.72, pine: 0.8, river: 0.1, bridge: 0.2 } as const;

const veil = (alpha: number): string => `linear-gradient(rgb(13 0 21 / ${alpha}) 0 100%)`;
const stripes = (angle: number, color: string, width: number, pitch: number): string =>
  `repeating-linear-gradient(${angle}deg, ${color} 0 ${width}px, transparent ${width}px ${pitch}px)`;

// 川の絵は盤面いっぱいで1枚。マスごとに自分の場所を切り出すので、列の中で水面がつながる
const riverAt = ({ x, y }: Position): string => {
  const percent = (index: number): string => `${((index / (BOARD_SIZE - 1)) * 100).toFixed(2)}%`;
  return `url(${RIVER_ART}) ${percent(x)} ${percent(y)} / ${BOARD_SIZE * 100}% ${BOARD_SIZE * 100}%`;
};

const DOTS = `radial-gradient(rgb(0 0 0 / 0.55) 0.9px, transparent 1.4px) 0 0 / 6px 6px`;
const OFF_ROAD_SHADE = `rgb(0 0 0 / ${VEIL.offRoad})`;

const groundLayers = (ground: CellGround): ReadonlyArray<string> => {
  if (ground === 'off-road') return [DOTS, `linear-gradient(${OFF_ROAD_SHADE} 0 100%)`];
  // 小路は、マスのまんなか半分の幅だけが道
  if (ground === 'koji') return [`linear-gradient(${OFF_ROAD_SHADE} 0 25%, transparent 25% 75%, ${OFF_ROAD_SHADE} 75% 100%)`];
  return [];
};

const terrainLayers = ({ terrain, position, ground }: FloorCell): ReadonlyArray<string> => {
  switch (terrain) {
    case 'wall':
      return [stripes(0, COLORS.sumi, 2, 9), veil(VEIL.wall)];
    case 'gate':
      return [veil(VEIL.gate)];
    case 'pine':
      return [veil(VEIL.pine)];
    case 'river':
      return [stripes(170, COLORS.sumi, 1, 7), veil(VEIL.river), riverAt(position)];
    case 'bridge':
      return [veil(VEIL.bridge), `url(${BRIDGE_ART}) center / cover`];
    case 'ground':
      return groundLayers(ground);
  }
};

const dangerLayers = (isCalmed: boolean): ReadonlyArray<string> => [
  stripes(45, isCalmed ? CALMED_SHU : COLORS.shu, 3, 10),
  veil(VEIL.danger),
];

/** 上の層から順に並べた、マスの background */
export const floorCellLayers = (cell: FloorCell): string => {
  // 朝日の明るさは地に当てる。松は、その上でも暗いまま（入れないと分かるように）
  const [rays, light] = cell.isSunlit && !cell.isDanger ? [[stripes(90, COLORS.oudo, 1, 6)], [`linear-gradient(${COLORS.oudo}4d 0 100%)`]] : [[], []];
  return [...(cell.isDanger ? dangerLayers(cell.isCalmed) : []), ...rays, ...terrainLayers(cell), ...light, 'transparent'].join(', ');
};

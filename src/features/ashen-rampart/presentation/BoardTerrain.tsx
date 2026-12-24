/**
 * 灰燼の城壁 - 盤面の地面（見た目の作り直し・設計書 2026-12-04 §6）
 *
 * 草原・土の道・岩の高台・ぬかるみ・城を1枚の SVG で描き、盤面（Frame）の一番下に敷く。
 * セルは透明にして上に重ねるので、位置の決め方（百分率・cqw）と読み上げは変わらない。
 * 地面は地図が変わらない限り変わらないため React.memo で包み、1 tick ごとの再描画で描き直さない。
 */
import React, { useId } from 'react';
import styled from 'styled-components';
import type { CellPos, StageMap } from '../domain/board/stage-map';
import { BOARD_COLORS } from './board-colors';
import { TERRAIN_CELL_UNIT as U, terrainShapesOf } from './board-terrain-shapes';
import { LIFE_INITIAL } from '../domain/combat/combat-state';
import { COLORS } from './theme';
import { DANGER_LIFE } from './life-thresholds';

/** 道の縁の幅（マスの幅いっぱい）と道の幅（縁を残してほぼ埋める） */
const ROAD_EDGE_WIDTH = U;
const ROAD_WIDTH = U * 0.88;

/** 城の石・石の線・門・旗（旗は危険の赤を使わない。設計書 §6） */
const FORT_STONE = '#a9a59a';
const FORT_LINE = '#3a372f';
const FORT_GATE = '#3a2a1a';

const TerrainSvg = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
`;

/** url(#…) に入れても崩れない id にする（useId は記号を含む） */
const safeIdOf = (raw: string): string => `terrain-grass-${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`;

/** 草原の模様（地の色と短い草の線）。1マスごとに繰り返す */
const GrassPattern: React.FC<{ id: string }> = ({ id }) => (
  <pattern id={id} width={U} height={U} patternUnits="userSpaceOnUse">
    <rect width={U} height={U} fill={BOARD_COLORS.grass} />
    <path
      d="M14 26 l3 -8 M19 28 l-1 -9 M62 18 l3 -8 M67 20 l-2 -8 M36 66 l3 -9 M41 68 l-1 -8 M80 74 l3 -8 M85 76 l-1 -9 M22 88 l3 -8"
      stroke={BOARD_COLORS.grassBlade}
      strokeWidth={3}
      strokeLinecap="round"
    />
  </pattern>
);

/** 道の折れ線の共通の属性。角は miter にして、曲がり角でもマスの内側を道で埋める（印と矢印が道に載る） */
const ROAD_LINE_PROPS = { fill: 'none', strokeLinejoin: 'miter', strokeLinecap: 'square' } as const;

/** 高台: 角丸の岩の台と山形の線 */
const HighGround: React.FC<{ pos: CellPos }> = ({ pos }) => (
  <g data-terrain="high" transform={`translate(${pos.x * U} ${pos.y * U})`}>
    <rect x={6} y={6} width={88} height={88} rx={14} fill={BOARD_COLORS.rock} stroke={COLORS.dominant} strokeOpacity={0.5} strokeWidth={3} />
    <path d="M16 70 L34 46 L48 60 L64 36 L84 68" fill="none" stroke={COLORS.secondary} strokeOpacity={0.45} strokeWidth={5} strokeLinejoin="round" />
  </g>
);

/** 滞留: 道の上の茶の水たまり */
const Mud: React.FC<{ pos: CellPos }> = ({ pos }) => (
  <g data-terrain="mud" transform={`translate(${pos.x * U} ${pos.y * U})`}>
    <ellipse cx={50} cy={54} rx={36} ry={24} fill={BOARD_COLORS.mud} />
    <ellipse cx={38} cy={48} rx={10} ry={4} fill={COLORS.secondary} fillOpacity={0.25} />
  </g>
);

/** 砦の傷み。体力そのものでなく3段階だけを渡し、段階が変わらない限り描き直さない */
export type FortState = 'intact' | 'damaged' | 'critical';

/** 体力から砦の傷みの段階を求める（半分以下でひび、危険域で炎） */
export const fortStateOf = (life: number): FortState => {
  if (life <= DANGER_LIFE) return 'critical';
  if (life <= LIFE_INITIAL / 2) return 'damaged';
  return 'intact';
};

/** 炎の色（危険の赤とは別に、形でも伝える） */
const FORT_FLAME = '#e8873a';

/** 砦: 胸壁・門・旗の城。damaged はひび、critical はひび＋炎を加える */
const Fort: React.FC<{ pos: CellPos; state: FortState }> = ({ pos, state }) => (
  <g data-terrain="fort" data-state={state} transform={`translate(${pos.x * U} ${pos.y * U})`}>
    <rect x={16} y={36} width={68} height={54} fill={FORT_STONE} stroke={FORT_LINE} strokeWidth={3} />
    <path d="M16 36 V24 H28 V36 M40 36 V24 H60 V36 M72 36 V24 H84 V36" fill={FORT_STONE} stroke={FORT_LINE} strokeWidth={3} />
    <path d="M42 90 V66 A8 8 0 0 1 58 66 V90 Z" fill={FORT_GATE} />
    <line x1={50} y1={24} x2={50} y2={4} stroke={FORT_LINE} strokeWidth={3} />
    <polygon points="50,4 70,10 50,16" fill={COLORS.secondary} stroke={FORT_LINE} strokeWidth={2} />
    {state !== 'intact' && (
      <path
        data-fort-part="crack"
        d="M28 40 L34 54 L26 62 L33 76 M70 38 L64 52 L72 62 L66 78"
        fill="none"
        stroke={FORT_LINE}
        strokeWidth={3}
        strokeLinejoin="miter"
      />
    )}
    {state === 'critical' && (
      <path
        data-fort-part="flame"
        d="M20 36 Q18 24 26 14 Q26 24 32 26 Q32 18 38 10 Q42 24 38 36 Z M62 36 Q60 26 68 16 Q68 26 74 28 Q76 20 80 14 Q86 26 80 36 Z"
        fill={FORT_FLAME}
        stroke={FORT_LINE}
        strokeWidth={2}
      />
    )}
  </g>
);

const BoardTerrainBase: React.FC<{ map: StageMap; fortLife?: number }> = ({ map, fortLife = LIFE_INITIAL }) => {
  const fortState = fortStateOf(fortLife);
  const grassId = safeIdOf(useId());
  const { roads, high, mud, fort } = terrainShapesOf(map);
  return (
    <TerrainSvg
      data-testid="board-terrain"
      viewBox={`0 0 ${map.width * U} ${map.height * U}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <GrassPattern id={grassId} />
      </defs>
      <rect width={map.width * U} height={map.height * U} fill={`url(#${grassId})`} />
      {high.map((pos) => (
        <HighGround key={`${pos.x},${pos.y}`} pos={pos} />
      ))}
      {/* 全レーンの縁を先に描き、その後で全レーンの道を描く（後のレーンの縁が先の道に重ならない） */}
      <g data-terrain="road-edge">
        {roads.map((road) => (
          <polyline key={road.lane} points={road.points} stroke={BOARD_COLORS.roadEdge} strokeWidth={ROAD_EDGE_WIDTH} {...ROAD_LINE_PROPS} />
        ))}
      </g>
      {roads.map((road) => (
        <g key={road.lane} data-terrain="road" data-lane={road.lane}>
          <polyline points={road.points} stroke={BOARD_COLORS.road} strokeWidth={ROAD_WIDTH} {...ROAD_LINE_PROPS} />
        </g>
      ))}
      {mud.map((pos) => (
        <Mud key={`${pos.x},${pos.y}`} pos={pos} />
      ))}
      <Fort pos={fort} state={fortState} />
    </TerrainSvg>
  );
};

/** 盤面の地面。map と砦の傷みの段階が変わらない限り描き直さない */
export const BoardTerrain = React.memo(
  BoardTerrainBase,
  // 体力の数値でなく傷みの段階（3値）が同じなら描き直さない
  (prev, next) =>
    prev.map === next.map && fortStateOf(prev.fortLife ?? LIFE_INITIAL) === fortStateOf(next.fortLife ?? LIFE_INITIAL)
);
BoardTerrain.displayName = 'BoardTerrain';

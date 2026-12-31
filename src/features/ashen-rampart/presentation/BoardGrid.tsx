/**
 * 灰燼の城壁 - 盤面
 *
 * 経路（2レーン）・地形・設置物・敵を1つの視覚野にまとめる。
 * 地面（草原・道・高台・ぬかるみ・城）は BoardTerrain の SVG を一番下に敷き、セルは透明にして上に重ねる。
 * カード選択中は置けないマスに灰色の斜線を重ねる（反復7 画面の寸法 §3.5）。
 * 配置の要る札を選んでいる間は、乗せたマス（マウス・キーボードの焦点）が置けるマスなら
 * 白い点線の枠と半透明の札の絵を重ね（道のマスでも出す）、敵の射程内なら
 * 「射程内：置けるが削られる」と知らせる（§3.5.2・見た目の作り直しの設計書 §6）。
 * 攻撃塔・支援塔なら、置いた後と同じ射程の輪も出す（Issue #460）。
 *
 * z 順序: 地面の SVG(0) < セル(0) < 台座(0) = 影(0) < エフェクト(1) < 状態バー(2) < 敵マーカー(3) < 射程の知らせ(4)。
 * 台座は BoardEffectLayer より前に置き、攻撃エフェクトが台座の上に乗る
 * ようにする。状態バーは反復2・3 と同じ理由で BoardEffectLayer より後に置き、
 * エフェクトが状態バーを覆わないようにする。
 */
import React, { useState } from 'react';
import styled from 'styled-components';
import type { CellPos, PathDirection, StageMap } from '../domain/board/stage-map';
import {
  coveredPathCells,
  fortressCell,
  isHighGround,
  isPathCell,
  isSlowCell,
  laneOf,
  pathDirectionAt,
} from '../domain/board/stage-map';
import type { CombatState } from '../domain/combat/combat-state';
import { stackEnemies } from './enemy-stack';
import { EnemyMarker } from './EnemyMarker';
import { buildPlates, ghostPlateOf, plateKeyOf, plateRangeOf, type PlateModel } from './board-plates';
import { UnitPlate } from './UnitPlate';
import { PlacedStatusBar } from './PlacedStatusBar';
import { RangeOverlay } from './RangeOverlay';
import { roleLabelOf } from './unit-visual';
import { BoardEffectLayer } from './BoardEffectLayer';
import type { Effect } from './combat-effects';
import { COLORS } from './theme';
import {
  BLOCKED_HATCH_IMAGE,
  BLOCKED_SHADE_COLOR,
  CELL_ARROW_OPACITY,
  LANE_MARK_OPACITY,
} from './board-colors';
import { BoardTerrain } from './BoardTerrain';

const samePos = (a: CellPos, b: CellPos): boolean => a.x === b.x && a.y === b.y;

/**
 * 設置済みセルに常時描く印の上限（台座・文字・状態バー）
 *
 * 反復2 の MAX_CONCURRENT_EFFECTS と同じ考え方。情報を足すほど盤面は
 * 読めなくなるため、上限を定数で持ち、テストで機械的に守る（設計書 §4.6）。
 */
export const MAX_CELL_MARKS = 3;

const Frame = styled.div<{ $columns: number; $rows: number }>`
  position: relative;
  display: grid;
  grid-template-columns: repeat(${({ $columns }) => $columns}, 1fr);
  grid-template-rows: repeat(${({ $rows }) => $rows}, 1fr);
  aspect-ratio: ${({ $columns, $rows }) => `${$columns} / ${$rows}`};
  /* 盤面の上限は外側の枠（StageView の BoardWrapper・1マス 96px × 9 = 864px）が決める
     （画面の寸法の設計書 §3.2。段階2 までの max-width: 720px は外した） */
  width: 100%;
  margin: 0 auto;
  background: ${COLORS.dominant};
  border: 1px solid ${COLORS.grid};
  /* EnemyMarker・台座・状態バーが cqw 単位で盤面幅に追従できるようにコンテナ化する
     （設計書 §9.7 最小対応幅 360px でも符号の比率が崩れない） */
  container-type: inline-size;
`;

/** セルの枠線。地面の SVG の上に薄く重ね、置く単位だけ分かるようにする */
const CELL_BORDER = 'rgba(0,0,0,0.18)';

/** セルは透明（地面は BoardTerrain が描く） */
const Cell = styled.button<{ $highlighted: boolean }>`
  position: relative;
  border: 1px solid ${CELL_BORDER};
  background: transparent;
  cursor: ${({ $highlighted }) => ($highlighted ? 'pointer' : 'default')};
  color: ${COLORS.secondary};
  font-size: 11px;
  padding: 0;
  /* タッチでは、押している間だけ下見が出る。長押しで文字の選択や拡大に入らないようにする */
  touch-action: manipulation;
  user-select: none;
  -webkit-touch-callout: none;
  /* ハイライト中はタッチ対象を 44px 以上に広げる（視覚サイズは変えない） */
  ${({ $highlighted }) =>
    $highlighted
      ? `
    &::after {
      content: '';
      position: absolute;
      inset: 50% auto auto 50%;
      width: max(44px, 100%);
      height: max(44px, 100%);
      transform: translate(-50%, -50%);
    }
  `
      : ''}
`;

/**
 * 置けないセルの印（反復7 画面の寸法・設計書 §3.5）
 *
 * 暗い覆い（補助）と灰色の斜線（主）を重ねる（見た目の作り直し設計書 §10。点の網目から替えた）
 * 覆いは背景色、斜線は背景画像にする（opacity で覆いを薄くすると斜線も薄くなる）
 */
const BlockedMesh = styled.span`
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-color: ${BLOCKED_SHADE_COLOR};
  background-image: ${BLOCKED_HATCH_IMAGE};
`;

/**
 * レーンの識別印（経路セルの左上に置く）
 *
 * data-lane 属性だけでは目に見えないため、レーンごとに形を変えて
 * グレースケールでも判別できるようにする（enemy-visual.ts と同じ方針。
 * 色だけに情報を載せない）。明るい道の上で読めるよう暗い dominant で描き、
 * 道の帯（マスの 6% 内側から）の内側に収まるよう、端から 10% 離して置く。
 */
type LaneMarkShape = 'circle' | 'square' | 'triangle';

/** レーン index → 印の形（段階3・設計書 §7。0＝丸・1＝四角・2＝三角）。4本目以降は来ない想定で三角に寄せる */
const LANE_MARK_SHAPES: readonly LaneMarkShape[] = ['circle', 'square', 'triangle'];
const laneMarkShapeOf = (laneIndex: number): LaneMarkShape =>
  LANE_MARK_SHAPES[laneIndex] ?? 'triangle';

const LaneMark = styled.span<{ $shape: LaneMarkShape }>`
  position: absolute;
  top: 10%;
  left: 10%;
  width: 5px;
  height: 5px;
  background: ${COLORS.dominant};
  opacity: ${LANE_MARK_OPACITY};
  border-radius: ${({ $shape }) => ($shape === 'circle' ? '50%' : $shape === 'square' ? '1px' : '0')};
  clip-path: ${({ $shape }) => ($shape === 'triangle' ? 'polygon(50% 0, 100% 100%, 0 100%)' : 'none')};
  pointer-events: none;
`;

/** 経路の進行方向（レーンごとに算出）。ラベル・占有アイコンと排他にしない。レーン印と同じく暗い色で道の帯の内側に置く */
const CellArrow = styled.span`
  position: absolute;
  right: 10%;
  bottom: 8%;
  font-size: 10px;
  color: ${COLORS.dominant};
  opacity: ${CELL_ARROW_OPACITY};
  pointer-events: none;
`;

/** 乗せたマスに出す札の絵の不透明度（見た目の作り直しの設計書 §6） */
const PLACEMENT_ART_OPACITY = 0.75;

/** 乗せたマスの枠を、マスの辺に対してどれだけ内側に置くか（割合） */
const PLACEMENT_FRAME_INSET = 0.04;

/**
 * 乗せた表示の層（§3.5.2 の影を、見た目の作り直しの設計書 §6 で置き換えた）
 *
 * Frame と同じ大きさに広げ、中の UnitPlate の百分率・cqw の位置をそのまま使う。
 * 層全体は薄めない（白い点線の枠まで薄まると草原の上で見えないため）。薄めるのは札の絵だけ。
 * 乗せるたびに点滅しないよう、台座の popIn を止める（詳細度を上げて台座の animation に勝たせる）
 */
const GhostLayer = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;

  && * {
    animation: none;
  }
`;

/** 札の絵の層。不透明度だけを持ち、位置は中の UnitPlate が決める */
const PlacementArt = styled.div`
  position: absolute;
  inset: 0;
  opacity: ${PLACEMENT_ART_OPACITY};
`;

/** 乗せたマスの白い点線の枠。位置は盤面に対する百分率で決める（UnitPlate と同じ考え方） */
const PlacementFrame = styled.div<{ $left: number; $top: number; $width: number; $height: number }>`
  position: absolute;
  left: ${({ $left }) => $left}%;
  top: ${({ $top }) => $top}%;
  width: ${({ $width }) => $width}%;
  height: ${({ $height }) => $height}%;
  box-sizing: border-box;
  border: 3px dashed rgba(255, 255, 255, 0.9);
  border-radius: 10%;
  background: rgba(255, 255, 255, 0.15);
`;

/** 乗せたマスに、白い点線の枠と半透明の札の絵を重ねる */
const PlacementGhost: React.FC<{ plate: PlateModel; columns: number; rows: number }> = ({
  plate,
  columns,
  rows,
}) => {
  const { pos } = plate;
  return (
    <GhostLayer data-testid="placement-ghost" data-x={pos.x} data-y={pos.y} aria-hidden="true">
      <PlacementFrame
        data-testid="placement-frame"
        $left={((pos.x + PLACEMENT_FRAME_INSET) / columns) * 100}
        $top={((pos.y + PLACEMENT_FRAME_INSET) / rows) * 100}
        $width={((1 - 2 * PLACEMENT_FRAME_INSET) / columns) * 100}
        $height={((1 - 2 * PLACEMENT_FRAME_INSET) / rows) * 100}
      />
      <PlacementArt data-testid="placement-art">
        <UnitPlate plate={plate} columns={columns} rows={rows} />
      </PlacementArt>
    </GhostLayer>
  );
};

/**
 * 射程の輪に入る道のマス。地面のすぐ上に白を薄く敷いて明るくする（Issue #460）
 *
 * 置ける印・射程の知らせと紛れないよう、枠も斜線も付けない。必ず輪と一緒に出す。
 */
const CoveredPathCell = styled.span<{ $left: number; $top: number; $width: number; $height: number }>`
  position: absolute;
  left: ${({ $left }) => $left}%;
  top: ${({ $top }) => $top}%;
  width: ${({ $width }) => $width}%;
  height: ${({ $height }) => $height}%;
  background: rgba(255, 255, 255, 0.45);
  pointer-events: none;
`;

/** 台座の射程に入る道のマス。砦は敵が着いた時点で漏れになるので除く */
const coveredCellsOf = (map: StageMap, plate: PlateModel | undefined): CellPos[] => {
  if (!plate) return [];
  const range = plateRangeOf(plate);
  if (range <= 0) return [];
  const fort = fortressCell(map);
  return coveredPathCells(map, plate.pos, range).filter((cell) => !fort || !samePos(cell, fort));
};

/** 射程の知らせの文言（§3.5.2） */
export const REACH_HINT_TEXT = '射程内：置けるが削られる';

type HintSide = 'above' | 'below';
type HintAlign = 'start' | 'center' | 'end';

/** 知らせの縦の置き場所。一番上の行では盤面の外に出ないよう下に置く */
const hintSideOf = (pos: CellPos): HintSide => (pos.y === 0 ? 'below' : 'above');

/** 知らせの横の揃え。知らせはマスより広いので、端の列では盤面の内側へ寄せる */
const hintAlignOf = (pos: CellPos, columns: number): HintAlign => {
  if (pos.x === 0) return 'start';
  if (pos.x === columns - 1) return 'end';
  return 'center';
};

const HINT_ANCHOR_X: Record<HintAlign, number> = { start: 0, center: 0.5, end: 1 };
const HINT_SHIFT_X: Record<HintAlign, string> = { start: '0', center: '-50%', end: '-100%' };

/** 射程の知らせ。敵マーカー（z 3）より前に出す */
const ReachHint = styled.div<{ $left: number; $top: number; $side: HintSide; $align: HintAlign }>`
  position: absolute;
  left: ${({ $left }) => $left}%;
  top: ${({ $top }) => $top}%;
  transform: translate(
    ${({ $align }) => HINT_SHIFT_X[$align]},
    ${({ $side }) => ($side === 'above' ? '-100%' : '0')}
  );
  z-index: 4;
  padding: 2px 6px;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  color: ${COLORS.dangerText};
  background: ${COLORS.dominant};
  border: 1px solid ${COLORS.dangerText};
  border-radius: 4px;
  pointer-events: none;
`;

/** 乗せたマスの近くに射程の知らせを置く。位置は UnitPlate と同じく盤面に対する百分率で決める */
const ReachHintAt: React.FC<{ pos: CellPos; columns: number; rows: number }> = ({ pos, columns, rows }) => {
  const side = hintSideOf(pos);
  const align = hintAlignOf(pos, columns);
  return (
    <ReachHint
      data-testid="placement-reach-hint"
      data-side={side}
      data-align={align}
      aria-hidden="true"
      $left={((pos.x + HINT_ANCHOR_X[align]) / columns) * 100}
      $top={((side === 'above' ? pos.y : pos.y + 1) / rows) * 100}
      $side={side}
      $align={align}
    >
      {REACH_HINT_TEXT}
    </ReachHint>
  );
};

const ARROW_GLYPH: Record<PathDirection, string> = {
  right: '→',
  left: '←',
  up: '↑',
  down: '↓',
};

interface Props {
  map: StageMap;
  state: CombatState;
  /** 配置可能なマス（カード選択中のみ非空） */
  placeableCells: readonly CellPos[];
  effects: readonly Effect[];
  onCellClick: (pos: CellPos) => void;
  /** 能力表示の対象（未選択なら undefined） */
  inspectedPlate?: PlateModel;
  /**
   * 敵の射程が届く経路外セル（守り手の選択中のみ非空。反復7 段階2・§4.3 #5）。
   * 塗りは変えず、読み上げの「敵の射程内」と、乗せたマスの射程の知らせに使う（§3.5.2）
   */
  reachHintCells?: readonly CellPos[];
  /** 網目を重ねる置けないセル（配置の要る札を選んでいる間のみ非空。反復7 §3.5） */
  blockedCells?: readonly CellPos[];
  /** 配置の要る札を選んでいる間の札の id（影に使う。一時停止中は undefined。§3.5.2） */
  placingCardId?: string;
}

/** セル座標("x,y") → 所属レーン番号。砦は全レーン共通のため先に見つかった方を採る */
const buildLaneIndexByCell = (map: StageMap): Map<string, number> => {
  const result = new Map<string, number>();
  map.lanes.forEach((lane, laneIndex) => {
    lane.forEach((c) => {
      const key = plateKeyOf(c);
      if (!result.has(key)) result.set(key, laneIndex);
    });
  });
  return result;
};

export const BoardGrid: React.FC<Props> = ({
  map,
  state,
  placeableCells,
  effects,
  onCellClick,
  inspectedPlate,
  reachHintCells = [],
  blockedCells = [],
  placingCardId,
}) => {
  // 乗せたマス（マウス・キーボードの焦点）。盤面の見た目だけの状態なのでフックに上げない
  const [hoveredCell, setHoveredCell] = useState<CellPos | undefined>(undefined);
  const cells: CellPos[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) cells.push({ x, y });
  }
  // 敵は自身の laneIndex を持つため、map をそのまま渡してレーンごとに座標を解決させる
  const stacks = stackEnemies(state.enemies, map);
  const laneIndexByCell = buildLaneIndexByCell(map);
  const plates = buildPlates(state, map);
  const plateByCell = new Map(plates.map((plate) => [plate.key, plate]));
  // 影は「選んだ札がある」かつ「乗せたマスが置けるマス」のときだけ。置けないマス・設置物のあるマス・
  // 魔力炉の配置待ちは placeableCells に入らないので、ここで自然に除かれる
  const ghostCell =
    placingCardId !== undefined && hoveredCell !== undefined && placeableCells.some((c) => samePos(c, hoveredCell))
      ? hoveredCell
      : undefined;
  const ghostPlate =
    ghostCell !== undefined && placingCardId !== undefined ? ghostPlateOf(placingCardId, ghostCell, { state, map }) : undefined;
  // 輪は1つだけ出す。下見している間は、開いている能力表示より下見を優先する
  const rangePlate = ghostPlate ?? inspectedPlate;
  const hintCell =
    ghostCell !== undefined && reachHintCells.some((c) => samePos(c, ghostCell)) ? ghostCell : undefined;

  return (
    <Frame $columns={map.width} $rows={map.height}>
      <BoardTerrain map={map} fortLife={state.life} />
      {coveredCellsOf(map, rangePlate).map((cell) => (
        <CoveredPathCell
          key={plateKeyOf(cell)}
          data-testid="covered-path-cell"
          data-x={cell.x}
          data-y={cell.y}
          aria-hidden="true"
          $left={(cell.x / map.width) * 100}
          $top={(cell.y / map.height) * 100}
          $width={100 / map.width}
          $height={100 / map.height}
        />
      ))}
      {cells.map((pos) => {
        const isPath = isPathCell(map, pos);
        const laneIndex = laneIndexByCell.get(plateKeyOf(pos));
        const direction =
          laneIndex !== undefined ? pathDirectionAt(laneOf(map, laneIndex), pos) : undefined;
        const highlighted = placeableCells.some((c) => samePos(c, pos));
        const threatened = !isPath && reachHintCells.some((c) => samePos(c, pos));
        const blocked = blockedCells.some((c) => samePos(c, pos));
        const plate = plateByCell.get(plateKeyOf(pos));
        const terrain = isHighGround(map, pos) ? '高台' : isSlowCell(map, pos) ? '滞留' : '';
        const occupantText = plate
          ? `${roleLabelOf(plate.visual.role)} ${plate.visual.name}`
          : undefined;
        const label = [
          `${pos.x},${pos.y}`,
          isPath ? '経路' : '経路外',
          terrain,
          occupantText,
          highlighted ? 'ここに置ける' : '',
          blocked ? '置けない' : '',
          threatened ? '敵の射程内' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <Cell
            key={plateKeyOf(pos)}
            type="button"
            data-testid={`cell-${pos.x}-${pos.y}`}
            data-path={isPath ? 'true' : 'false'}
            data-lane={laneIndex}
            data-threatened={threatened ? 'true' : 'false'}
            data-blocked={blocked ? 'true' : 'false'}
            $highlighted={highlighted}
            aria-label={label}
            onClick={() => onCellClick(pos)}
            onPointerEnter={() => setHoveredCell(pos)}
            onPointerLeave={() => setHoveredCell(undefined)}
            onFocus={() => setHoveredCell(pos)}
            onBlur={() => setHoveredCell(undefined)}
          >
            {blocked && <BlockedMesh data-mark="blocked" aria-hidden="true" />}
            {/* 設置物が乗ったマスではレーン印と矢印を隠す。配置時点で判断済みの
                情報であり、上限3を守るために優先度が最も低い（設計書 §4.6） */}
            {!plate && laneIndex !== undefined && (
              <LaneMark
                data-mark="lane"
                data-shape={laneMarkShapeOf(laneIndex)}
                aria-hidden="true"
                $shape={laneMarkShapeOf(laneIndex)}
              />
            )}
            {!plate && direction && (
              <CellArrow data-mark="arrow" aria-hidden="true">{ARROW_GLYPH[direction]}</CellArrow>
            )}
          </Cell>
        );
      })}
      {plates.map((plate) => (
        <UnitPlate key={plate.key} plate={plate} columns={map.width} rows={map.height} />
      ))}
      {ghostPlate && <PlacementGhost plate={ghostPlate} columns={map.width} rows={map.height} />}
      <BoardEffectLayer effects={effects} map={map} />
      {plates.map((plate) => (
        <PlacedStatusBar key={plate.key} plate={plate} columns={map.width} rows={map.height} />
      ))}
      {rangePlate && <RangeOverlay plate={rangePlate} columns={map.width} rows={map.height} />}
      {stacks.map((stack) => (
        <EnemyMarker key={stack.id} stack={stack} columns={map.width} rows={map.height} />
      ))}
      {hintCell && <ReachHintAt pos={hintCell} columns={map.width} rows={map.height} />}
    </Frame>
  );
};

/**
 * 灰燼の城壁 - 各層の前に地図へ添える短い説明（Issue #460）
 *
 * 道ごとの入口に「名前と最初の波」、高台とぬかるみに「働き」を1つずつ添える。
 * 出すのは「開始」を押すまでの間だけなので、戦闘中の盤面の印は増えない。
 */
import React from 'react';
import styled from 'styled-components';
import type { CellPos, StageMap } from '../domain/board/stage-map';
import { entranceCell, isPathCell } from '../domain/board/stage-map';
import type { WaveDefinition } from '../domain/combat/waves';
import { HIGH_GROUND_DAMAGE_MULT } from '../domain/combat/unit-stats';
import { firstWaveByLane } from './wave-preview';
import { COLORS } from './theme';

type LabelKind = 'lane' | 'terrain';
type LabelSide = 'above' | 'below';

interface MapLabel {
  text: string;
  pos: CellPos;
  kind: LabelKind;
  side: LabelSide;
}

export const HIGH_GROUND_LABEL = `高台 攻撃${HIGH_GROUND_DAMAGE_MULT}倍`;
export const SLOW_CELL_LABEL = 'ぬかるみ 敵が遅い';

/** 上に添えると道に重なる高台を避けて、説明を付ける高台を1つ選ぶ */
const labeledHighGround = (map: StageMap): CellPos | undefined => {
  const cells = map.highGround ?? [];
  return cells.find((cell) => cell.y > 0 && !isPathCell(map, { x: cell.x, y: cell.y - 1 })) ?? cells[0];
};

/** 地図に添える説明の一覧 */
export const prepareLabelsOf = (map: StageMap, waves: readonly WaveDefinition[]): MapLabel[] => {
  const lanes = firstWaveByLane(waves, map.laneNames).flatMap((text, laneIndex): MapLabel[] => {
    const pos = entranceCell(map, laneIndex);
    return pos ? [{ text, pos, kind: 'lane', side: pos.y === 0 ? 'below' : 'above' }] : [];
  });
  const high = labeledHighGround(map);
  const slow = map.slowCells?.[map.slowCells.length - 1];
  return [
    ...lanes,
    ...(high ? [{ text: HIGH_GROUND_LABEL, pos: high, kind: 'terrain', side: 'above' } as const] : []),
    ...(slow
      ? [
          {
            text: SLOW_CELL_LABEL,
            pos: slow,
            kind: 'terrain',
            side: slow.y === map.height - 1 ? 'above' : 'below',
          } as const,
        ]
      : []),
  ];
};

/** 盤面（BoardGrid の Frame）にぴったり重ねる層。文字の大きさを盤面の幅に追従させる */
const Layer = styled.div`
  position: absolute;
  inset: 0;
  container-type: inline-size;
  pointer-events: none;
  z-index: 4;
`;

const Label = styled.span<{ $x: number; $y: number; $side: LabelSide; $shiftX: string; $kind: LabelKind }>`
  position: absolute;
  left: ${({ $x }) => $x}%;
  top: ${({ $y }) => $y}%;
  transform: translate(${({ $shiftX }) => $shiftX}, ${({ $side }) => ($side === 'above' ? '-100%' : '0')});
  padding: 1px 5px;
  font-size: clamp(10px, 1.8cqw, 14px);
  line-height: 1.4;
  white-space: nowrap;
  color: ${({ $kind }) => ($kind === 'lane' ? COLORS.opportunity : COLORS.secondary)};
  background: ${COLORS.dominant};
  border: 1px solid currentColor;
  border-radius: 4px;
`;

export const PrepareLabels: React.FC<{ map: StageMap; waves: readonly WaveDefinition[] }> = ({ map, waves }) => (
  <Layer>
    {prepareLabelsOf(map, waves).map(({ text, pos, kind, side }) => {
      // 左端のマスでは盤面の内側へ寄せる（説明はマスより広い）
      const isLeftEdge = pos.x === 0;
      return (
        <Label
          key={text}
          data-testid="prepare-label"
          $kind={kind}
          $side={side}
          $x={((pos.x + (isLeftEdge ? 0 : 0.5)) / map.width) * 100}
          $y={((side === 'above' ? pos.y : pos.y + 1) / map.height) * 100}
          $shiftX={isLeftEdge ? '0' : '-50%'}
        >
          {text}
        </Label>
      );
    })}
  </Layer>
);

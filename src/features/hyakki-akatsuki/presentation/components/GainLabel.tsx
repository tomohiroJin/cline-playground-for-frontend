/**
 * 見覚えた手で増えた得点の理由を、童のそばに出す札（例「新しい形 +100」「3手つづけて +30」）。
 *  - 地面の模様・朱の斜線・妖怪の札と紛れないよう、生成りで塗りつぶして文字を抜く（盤面のほかの物は、どれも暗い地）
 *  - 次に動けるマスには重ねない（gain-label-spot.ts）。指やマウスは素通しするので、下のマスも押せる
 *  - 動きは付けない。親が次の手の理由に入れ替えるので、次の手を打つと消える
 */
import React from 'react';
import styled from 'styled-components';
import type { Position } from '../../domain/position';
import type { ScoreGain } from '../../domain/score';
import { COLORS } from '../colors';
import { LABEL_COLUMNS, chooseLabelSpot, toBoardPercent } from '../gain-label-spot';
import type { LabelObstacles, LabelSpot } from '../gain-label-spot';
import { describeGain } from '../gain-text';

const Spot = styled.div<{ $spot: LabelSpot }>`
  position: absolute;
  top: ${({ $spot }) => toBoardPercent($spot.row)};
  left: ${({ $spot }) => toBoardPercent($spot.column)};
  display: flex;
  align-items: ${({ $spot }) => ($spot.level === 'above' ? 'flex-end' : 'flex-start')};
  justify-content: ${({ $spot }) => ($spot.side === 'right' ? 'flex-start' : 'flex-end')};
  width: ${toBoardPercent(LABEL_COLUMNS)};
  height: ${toBoardPercent(1)};
  z-index: 3;
  pointer-events: none;
`;

const Label = styled.div`
  flex: none;
  padding: 1px 4px;
  border: 1px solid ${COLORS.shikkoku};
  border-radius: 4px;
  background: ${COLORS.kinari};
  color: ${COLORS.shikkoku};
  font-size: clamp(11px, 3.1vw, 12.5px);
  font-weight: 700;
  line-height: 1.25;
  text-align: left;
  white-space: nowrap;
`;

type GainLabelProps = LabelObstacles & {
  readonly gains: ReadonlyArray<ScoreGain>;
  readonly player: Position;
};

export const GainLabel: React.FC<GainLabelProps> = ({ gains, player, yokaiCells, dangerCells }) => (
  <Spot $spot={chooseLabelSpot(player, { yokaiCells, dangerCells })}>
    <Label data-testid="score-gain">
      {gains.map((gain) => (
        <div key={gain.kind} data-gain={gain.kind} data-points={gain.points}>
          {describeGain(gain)}
        </div>
      ))}
    </Label>
  </Spot>
);

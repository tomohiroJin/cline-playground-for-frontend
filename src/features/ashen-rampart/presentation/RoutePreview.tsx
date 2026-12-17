/**
 * 灰燼の城壁 - この遠征で戦う3ステージの予告（反復8・設計書 §4）
 *
 * デッキを組む前に、シードから決まる3ステージと型（速い／重い）を見せる。
 * 高さは見出し＋3行ぶんを固定で予約し、案内文のときも変えない
 * （シード欄の入力で足元の帯が伸び縮みしない）。
 */
import React from 'react';
import styled from 'styled-components';
import { STAGE_TEMPO_LABEL, type StageDefinition } from '../domain/expedition/stage-definition';

export const ROUTE_PREVIEW_HEADING = 'この遠征で戦うステージ';
export const ROUTE_PREVIEW_GUIDE = 'シードを数字で入れると、戦うステージが出ます';

const LINE_HEIGHT = 20;
/** 見出し1行＋ステージ3行 */
const RESERVED_HEIGHT = LINE_HEIGHT * 4;

const Box = styled.div`
  flex-basis: 100%;
  margin: 0;
  height: ${RESERVED_HEIGHT}px;
  overflow: hidden;
  font-size: 14px;
  line-height: ${LINE_HEIGHT}px;
`;

const Line = styled.p`
  margin: 0;
  height: ${LINE_HEIGHT}px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const RoutePreview: React.FC<{ stages: readonly StageDefinition[] | undefined }> = ({ stages }) => (
  <Box data-testid="route-preview">
    <Line>
      <strong>{ROUTE_PREVIEW_HEADING}</strong>
    </Line>
    {stages === undefined ? (
      <Line>{ROUTE_PREVIEW_GUIDE}</Line>
    ) : (
      stages.map((stage) => (
        <Line key={stage.id} data-testid="route-preview-row">
          {`層${stage.tier} ${stage.name} — ${STAGE_TEMPO_LABEL[stage.tempo]}`}
        </Line>
      ))
    )}
  </Box>
);

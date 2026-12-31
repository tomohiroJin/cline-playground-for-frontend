/**
 * 灰燼の城壁 - 各層を始めるボタン（Issue #460）
 *
 * 手札の上の通知と同じ高さの枠に出す。盤面を隠さず、どの画面の寸法でも手札と一緒に見え、
 * 始めた後に盤面と手札の位置が動かない。
 */
import React from 'react';
import styled from 'styled-components';
import { COLORS } from './theme';
import { HAND_NOTICE_LINE_PX, HAND_NOTICE_MAX_LINES } from './layout-constants';

const SLOT_PX = HAND_NOTICE_LINE_PX * HAND_NOTICE_MAX_LINES;
/** タップできる最小の高さ。枠との差は上下の余白へはみ出させる */
const BUTTON_PX = 44;

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  height: ${SLOT_PX}px;
`;

const Text = styled.span`
  font-size: 13px;
  line-height: 1.3;
`;

const Button = styled.button`
  flex: none;
  min-width: 128px;
  height: ${BUTTON_PX}px;
  margin: ${(SLOT_PX - BUTTON_PX) / 2}px 0;
  background: ${COLORS.opportunity};
  color: ${COLORS.dominant};
  border: none;
  border-radius: 4px;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
`;

export const START_PROMPT_TEXT = '時間は停止中。置けるのは開始後';

export const StartPrompt: React.FC<{ onStart: () => void }> = ({ onStart }) => (
  <Row data-testid="start-prompt">
    <Text>{START_PROMPT_TEXT}</Text>
    <Button type="button" onClick={onStart}>
      開始
    </Button>
  </Row>
);

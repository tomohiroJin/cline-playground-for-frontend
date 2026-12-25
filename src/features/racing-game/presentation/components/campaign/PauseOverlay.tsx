// キャンペーンのポーズ画面

import React from 'react';
import styled from 'styled-components';
import { Overlay, Panel, LargeTitle, PrimaryButton, TOKENS } from './campaign-styles';

const Actions = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
`;

const Hint = styled.p`
  font-size: 11px;
  line-height: 1.6;
  color: ${TOKENS.textSecondary};
  margin: 16px 0 0;
`;

export interface PauseOverlayProps {
  readonly onResume: () => void;
  readonly onBackToStageSelect: () => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({ onResume, onBackToStageSelect }) => (
  <Overlay role="dialog" aria-label="ポーズ">
    <Panel>
      <LargeTitle>PAUSED</LargeTitle>
      <Actions>
        <PrimaryButton onClick={onResume} autoFocus>RESUME</PrimaryButton>
        <PrimaryButton onClick={onBackToStageSelect}>STAGE SELECT</PrimaryButton>
      </Actions>
      <Hint>P: 再開 / ESC: ステージセレクトへ戻る</Hint>
    </Panel>
  </Overlay>
);

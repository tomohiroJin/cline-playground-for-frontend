/**
 * 元に戻す／やり直し。回数に上限は無い。
 */
import React from 'react';
import styled from 'styled-components';
import { fitWideText } from './text-width';
import { COLORS, CONTROL_SIZE_PX } from './theme';

type HistoryButtonsProps = {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
};

const Group = styled.div`
  display: flex;
  gap: 8px;
`;

const HistoryButton = styled.button`
  min-width: ${fitWideText(4, 12)};
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 12px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;
  touch-action: manipulation;

  &:disabled {
    border-style: dashed;
    opacity: 0.6;
    cursor: default;
  }
`;

const HistoryButtons: React.FC<HistoryButtonsProps> = ({ canUndo, canRedo, onUndo, onRedo }) => (
  <Group role="group" aria-label="元に戻す／やり直し">
    <HistoryButton type="button" disabled={!canUndo} onClick={onUndo}>
      元に戻す
    </HistoryButton>
    <HistoryButton type="button" disabled={!canRedo} onClick={onRedo}>
      やり直し
    </HistoryButton>
  </Group>
);

export default HistoryButtons;

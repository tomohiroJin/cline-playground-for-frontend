/**
 * 盤の拡大の切り替え。幅の広い盤面（15×15）を、幅の狭い画面で出すときだけ見せる。
 */
import React from 'react';
import styled from 'styled-components';
import { NOTICE_HEIGHT_PX } from './MitateNotice';
import { fitWideText } from './text-width';
import { COLORS, COMPACT_MAX_WIDTH_PX } from './theme';

type ZoomButtonProps = {
  readonly zoomed: boolean;
  readonly onToggle: () => void;
};

const Button = styled.button`
  display: none;
  flex: none;
  min-width: ${fitWideText(2, 8)};
  height: ${NOTICE_HEIGHT_PX}px;
  padding: 0 8px;
  border: 2px solid ${COLORS.shikkoku};
  border-radius: 4px;
  background: ${COLORS.kinari};
  color: ${COLORS.shikkoku};
  font-size: 0.875rem;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;

  &[aria-pressed='true'] {
    background: ${COLORS.shikkoku};
    color: ${COLORS.kinari};
  }

  &:focus-visible {
    outline: 3px solid ${COLORS.shuInk};
    outline-offset: 2px;
  }

  @media (max-width: ${COMPACT_MAX_WIDTH_PX}px) {
    display: block;
  }
`;

const ZoomButton: React.FC<ZoomButtonProps> = ({ zoomed, onToggle }) => (
  <Button type="button" aria-pressed={zoomed} onClick={onToggle}>
    拡大
  </Button>
);

export default ZoomButton;

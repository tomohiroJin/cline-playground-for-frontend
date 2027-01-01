/**
 * 音の入・切。どの画面でも、右上の余白（左上のホームへ戻るボタンの反対側）に出す。
 * 盤や見立ての札の場所を取らないように、並びの外に置く。入・切は、色ではなく文字で示す。
 */
import React from 'react';
import styled from 'styled-components';
import { fitWideText } from './text-width';
import { COLORS } from './theme';

type SoundToggleProps = {
  readonly enabled: boolean;
  readonly onToggle: () => void;
};

const Button = styled.button`
  position: absolute;
  top: 12px;
  right: 8px;
  min-width: ${fitWideText(3, 6, 1)};
  height: 40px;
  padding: 0 6px;
  border: 1px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 0.875rem;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;

  &[aria-pressed='false'] {
    border-style: dashed;
  }

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: 2px;
  }
`;

const SoundToggle: React.FC<SoundToggleProps> = ({ enabled, onToggle }) => (
  <Button type="button" aria-label="音" aria-pressed={enabled} onClick={onToggle}>
    音：{enabled ? '入' : '切'}
  </Button>
);

export default SoundToggle;

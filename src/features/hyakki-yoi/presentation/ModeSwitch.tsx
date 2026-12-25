/**
 * 「塗／×」の切り替え。クリック／タップで置く印を選ぶ。
 */
import React from 'react';
import styled from 'styled-components';
import type { PlacedMark } from '../domain/board';
import { COLORS, CONTROL_SIZE_PX } from './theme';

type ModeSwitchProps = {
  readonly mode: PlacedMark;
  readonly onChange: (mode: PlacedMark) => void;
};

const MODES: ReadonlyArray<{ readonly mark: PlacedMark; readonly label: string }> = [
  { mark: 'filled', label: '塗' },
  { mark: 'crossed', label: '×' },
];

const Group = styled.div`
  display: flex;
  gap: 8px;
`;

// 選んでいる側は色の反転に加えて、太い枠でも示す
const ModeButton = styled.button`
  min-width: ${CONTROL_SIZE_PX * 1.5}px;
  min-height: ${CONTROL_SIZE_PX}px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 1.25rem;
  cursor: pointer;
  touch-action: manipulation;

  &[aria-pressed='true'] {
    background: ${COLORS.kinari};
    color: ${COLORS.shikkoku};
    font-weight: bold;
    box-shadow: 0 0 0 3px ${COLORS.shu};
  }
`;

const ModeSwitch: React.FC<ModeSwitchProps> = ({ mode, onChange }) => (
  <Group role="group" aria-label="置く印の切り替え">
    {MODES.map(({ mark, label }) => (
      <ModeButton key={mark} type="button" aria-pressed={mode === mark} onClick={() => onChange(mark)}>
        {label}
      </ModeButton>
    ))}
  </Group>
);

export default ModeSwitch;

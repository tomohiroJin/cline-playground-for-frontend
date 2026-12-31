/**
 * 数字の読み方。最初の盤にだけ、例つきで1行出す。
 * 例は、盤と同じ和紙の紙片に、盤と同じ色のマスで描く（暗い地に直に置くと、塗ったマスが地に溶けて、白黒が逆に見えるため）。
 */
import React from 'react';
import styled from 'styled-components';
import { CLUE_GUIDE_TEXT } from '../domain/texts';
import { COLORS } from './theme';

/** 「2 1」の例。塗るマスが true */
const EXAMPLE: ReadonlyArray<boolean> = [true, true, false, true];
const EXAMPLE_LABEL = '2マス塗り、1マスあけて、1マス塗る';

// 書体が届いても盤面が動かないよう、折り返さず、行の高さも決めておく（字の基準線に例をそろえると、行の高さが書体で変わる）
const Guide = styled.p`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  margin: 0;
  font-size: 0.875rem;
  white-space: nowrap;
`;

const Example = styled.span`
  display: flex;
  flex: none;
  margin-left: 0.4em;
  padding: 2px 5px;
  background: ${COLORS.washi};
`;

const ExampleCell = styled.span`
  box-sizing: border-box;
  width: 15px;
  height: 15px;
  border: 1px solid ${COLORS.sumi};
  background: ${COLORS.washi};

  &[data-filled='true'] {
    background: ${COLORS.shikkoku};
  }
`;

const ClueGuide: React.FC = () => (
  <Guide>
    {CLUE_GUIDE_TEXT}
    <Example role="img" aria-label={EXAMPLE_LABEL}>
      {EXAMPLE.map((filled, index) => (
        <ExampleCell key={index} data-filled={filled} />
      ))}
    </Example>
  </Guide>
);

export default ClueGuide;

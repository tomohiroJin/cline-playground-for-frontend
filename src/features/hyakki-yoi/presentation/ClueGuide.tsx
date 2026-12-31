/**
 * 数字の読み方。最初の盤にだけ、例つきで1行出す。
 * 例のマスは盤と同じ色で描く（■□の字は、暗い地の上では盤と白黒が逆に見えるため）。
 */
import React from 'react';
import styled from 'styled-components';
import { CLUE_GUIDE_TEXT } from '../domain/texts';
import { COLORS } from './theme';

/** 「2 1」の例。塗るマスが true */
const EXAMPLE: ReadonlyArray<boolean> = [true, true, false, true];
const EXAMPLE_LABEL = '2マス塗り、1マスあけて、1マス塗る';

// 書体が届いても盤面が動かないよう、折り返さない
const Guide = styled.p`
  margin: 0;
  font-size: 0.875rem;
  white-space: nowrap;
`;

const Example = styled.span`
  display: inline-flex;
  margin-left: 0.4em;
  vertical-align: middle;
`;

const ExampleCell = styled.span`
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  border: 1px solid ${COLORS.sumi};
  background: ${COLORS.kinari};

  &[data-filled='true'] {
    background: ${COLORS.shikkoku};
    box-shadow: inset 0 0 0 1px ${COLORS.kinari};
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

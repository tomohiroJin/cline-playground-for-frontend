/**
 * 導入（1画面）。ボタンですぐに飛ばせる。
 */
import React from 'react';
import styled from 'styled-components';
import { INTRO_TEXT } from '../domain/texts';
import { COLORS, CONTROL_SIZE_PX } from './theme';

type IntroScreenProps = {
  readonly onClose: () => void;
};

const Story = styled.p`
  max-width: 22em;
  margin: 0;
  font-size: 1rem;
  line-height: 2;
  text-align: left;
`;

const StartButton = styled.button`
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 24px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.kinari};
  color: ${COLORS.shikkoku};
  font-size: 1rem;
  font-weight: bold;
  cursor: pointer;
`;

const IntroScreen: React.FC<IntroScreenProps> = ({ onClose }) => (
  <>
    <Story>{INTRO_TEXT}</Story>
    <StartButton type="button" onClick={onClose}>
      絵巻をひらく
    </StartButton>
  </>
);

export default IntroScreen;

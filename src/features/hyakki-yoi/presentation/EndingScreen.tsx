/**
 * 結末（1画面、縦書き）。12体がそろうと出す。ボタンですぐに飛ばせる。
 * 赤い円は、朝日とも守りの火とも決めない（design.md「進行と演出」）。
 */
import React from 'react';
import styled, { keyframes } from 'styled-components';
import { ENDING_TEXT } from '../domain/texts';
import { COLORS, CONTROL_SIZE_PX } from './theme';

type EndingScreenProps = {
  readonly onClose: () => void;
};

const rise = keyframes`
  from { opacity: 0; transform: translateY(32px); }
  to { opacity: 1; transform: translateY(0); }
`;

// 巻末に置く赤い円。動きを減らす設定では、昇らせずに最初から置く
const Sun = styled.div`
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: ${COLORS.shu};
  animation: ${rise} 2.4s ease-out both;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// 縦書き。行は右から左へ進む。画面の高さに収まらない分は、横に送る
const Story = styled.p`
  max-width: 100%;
  height: min(26em, 60vh);
  margin: 0;
  overflow-x: auto;
  font-size: 1rem;
  line-height: 1.9;
  text-align: left;
  writing-mode: vertical-rl;
`;

const CloseButton = styled.button`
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

const EndingScreen: React.FC<EndingScreenProps> = ({ onClose }) => (
  <>
    <Sun role="img" aria-label="巻末の赤い円" />
    <Story>{ENDING_TEXT}</Story>
    <CloseButton type="button" onClick={onClose}>
      絵巻へ戻る
    </CloseButton>
  </>
);

export default EndingScreen;

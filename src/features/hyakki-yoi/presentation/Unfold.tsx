/**
 * 写し終えた直後に、名前・朱印、控えの続き、解説を、順に見せる。
 * 絵巻から見返すときと、動きを減らす設定では、はじめから見せる。
 */
import React, { useState } from 'react';
import styled, { keyframes } from 'styled-components';

type UnfoldProps = {
  /** 写し終えた直後か（この部品が現れた時点で決まる） */
  readonly finishing: boolean;
  readonly delayMs: number;
  readonly children: React.ReactNode;
};

const show = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const Slot = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: 100%;

  &[data-unfolding='true'] {
    animation: ${show} 0.5s ease-out both;
  }

  @media (prefers-reduced-motion: reduce) {
    &[data-unfolding='true'] {
      animation: none;
    }
  }
`;

const Unfold: React.FC<UnfoldProps> = ({ finishing, delayMs, children }) => {
  const [unfolding] = useState(finishing);
  return (
    <Slot data-unfolding={unfolding} style={{ animationDelay: `${delayMs}ms` }}>
      {children}
    </Slot>
  );
};

export default Unfold;

/**
 * 百鬼うつし・暁 ― 辻をやり過ごす
 * 最初の縦切り: 亥の刻の盤面で、行列1体（鬼）をやり過ごして12手生き延びる。
 */
import React from 'react';
import styled from 'styled-components';
import { BOAR_HOUR } from '../domain/boar-hour';
import type { GameState } from '../domain/turn';
import { manifest } from '../manifest';
import { COLORS } from './colors';
import { Board } from './components/Board';
import { useAkatsukiGame } from './hooks/use-akatsuki-game';

const Screen = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  min-height: 100vh;
  /* 上の余白は、サイト共通の「戻る」ボタンと題名が重ならないための分 */
  padding: 64px 16px 24px;
  box-sizing: border-box;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  text-align: center;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 1.25rem;
`;

const Status = styled.p`
  margin: 0;
  min-height: 1.5em;
  font-size: 1.125rem;
`;

const Legend = styled.p`
  margin: 0;
  font-size: 0.875rem;
`;

const WaitButton = styled.button`
  min-width: 160px;
  min-height: 48px;
  padding: 8px 24px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 8px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 1.125rem;
  cursor: pointer;

  &:disabled {
    border-style: dashed;
    cursor: default;
    opacity: 0.6;
  }
`;

const describeStatus = (state: GameState, turnLimit: number): string => {
  switch (state.status) {
    case 'playing':
      return `残り ${turnLimit - state.step} 手`;
    case 'survived':
      return `${turnLimit}手、生き延びた。`;
    case 'caught':
      return '見つかった。';
  }
};

const HyakkiAkatsukiPage: React.FC = () => {
  const { state, act } = useAkatsukiGame(BOAR_HOUR);

  return (
    <Screen data-status={state.status}>
      <Title>{manifest.title}</Title>
      <Status role="status">{describeStatus(state, BOAR_HOUR.turnLimit)}</Status>
      <Board board={BOAR_HOUR} state={state} onMove={(direction) => act({ kind: 'move', direction })} />
      <WaitButton type="button" disabled={state.status !== 'playing'} onClick={() => act({ kind: 'wait' })}>
        どっこいしょ
      </WaitButton>
      <Legend>朱の斜線と「×」は、次の手で危険になるマス。隣のマスをタップ、または矢印キー・WASD で動く。</Legend>
    </Screen>
  );
};

export default HyakkiAkatsukiPage;

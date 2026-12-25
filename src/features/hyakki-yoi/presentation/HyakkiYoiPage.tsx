/**
 * 百鬼うつし・宵 ― 絵巻を写す
 * 最初の縦切り: 5×5 の固定問題を1問、塗って完成判定が出るところまで。
 */
import React, { useState } from 'react';
import styled from 'styled-components';
import { createEmptyBoard, isSolved, toggleCell } from '../domain/board';
import { FIRST_PUZZLE } from '../domain/first-puzzle';
import type { Grid } from '../domain/grid';
import { manifest } from '../manifest';
import NonogramBoard from './NonogramBoard';
import { COLORS } from './theme';

const Screen = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 100vh;
  padding: 24px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  text-align: center;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 1.5rem;
`;

// 完成の前後で盤面が動かないよう、表示の高さを先に確保する
const Completion = styled.p`
  min-height: 2em;
  margin: 0;
  color: ${COLORS.shu};
  font-size: 1.5rem;
  font-weight: bold;
`;

const HyakkiYoiPage: React.FC = () => {
  const { clues } = FIRST_PUZZLE;
  const [board, setBoard] = useState<Grid>(() => createEmptyBoard(clues));
  const solved = isSolved(board, clues);

  return (
    <Screen>
      <Title>{manifest.title}</Title>
      <NonogramBoard
        clues={clues}
        board={board}
        onToggle={(row, col) => setBoard((current) => toggleCell(current, row, col))}
      />
      <Completion role="status">{solved ? '完成' : ''}</Completion>
    </Screen>
  );
};

export default HyakkiYoiPage;

// 撃つ前の見通し（狙いの枠と、落ちる先の影）の表示のテスト

import React from 'react';
import { render, screen } from '@testing-library/react';
import { createBlock, createGameState, createGrid } from '../../__tests__/helpers/factories';
import type { GameState } from '../../domain/types';
import { GameBoard } from './GameBoard';

const SIZE = 30;

const renderBoard = (overrides: Partial<GameState>, playerX = 5) =>
  render(
    <GameBoard
      state={createGameState(overrides)}
      playerX={playerX}
      cellSize={SIZE}
      explosions={[]}
      trails={[]}
      laserX={null}
      showBlast={false}
    />
  );

/** 真ん中の5列目だけ空いた最下段 */
const createAlmostFullGrid = () => {
  const grid = createGrid();
  grid[17] = grid[17].map((_, x) => (x === 5 ? null : 'red'));
  return grid;
};

test('自機の列で次に当たるマスに枠、落ちる先に影が出ること', () => {
  const grid = createGrid();
  grid[17][5] = 'red';
  renderBoard({ grid, playerY: 16, blocks: [createBlock({ x: 5, y: 8 })] });
  expect(screen.getByTestId('shot-target')).toHaveStyle({ left: `${5 * SIZE}px`, top: `${8 * SIZE}px` });
  // 真下より低い、左隣の床へ落ちる
  expect(screen.getByTestId('shot-landing')).toHaveStyle({ left: `${4 * SIZE}px`, top: `${17 * SIZE}px` });
  expect(screen.getByTestId('shot-landing')).toHaveTextContent('');
});

test('そこへ落ちるとラインが揃うときだけ、影に印が付くこと', () => {
  renderBoard({ grid: createAlmostFullGrid(), playerY: 16, blocks: [createBlock({ x: 5, y: 8 })] });
  expect(screen.getByTestId('shot-landing')).toHaveTextContent('★');
});

test('硬い殻のブロックには枠だけが出て、影は出ないこと', () => {
  renderBoard({ blocks: [createBlock({ x: 5, y: 8, hard: true })] });
  expect(screen.getByTestId('shot-target')).toBeInTheDocument();
  expect(screen.queryByTestId('shot-landing')).not.toBeInTheDocument();
});

test('自機の列に当たるマスが無ければ、何も出ないこと', () => {
  renderBoard({ blocks: [createBlock({ x: 5, y: 8 })] }, 3);
  expect(screen.queryByTestId('shot-target')).not.toBeInTheDocument();
  expect(screen.queryByTestId('shot-landing')).not.toBeInTheDocument();
});

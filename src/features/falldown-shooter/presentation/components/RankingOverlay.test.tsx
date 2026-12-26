// ランキング表示のテスト

import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { RankingOverlay } from './RankingOverlay';

const save = (key: string, score: number) =>
  localStorage.setItem(`game_score_falling-shooter_${key}`, JSON.stringify([{ score, timestamp: 0, difficulty: key }]));

describe('RankingOverlay', () => {
  afterEach(() => localStorage.clear());

  test('以前からの記録は通常に、エンドレスの記録は別の枠に出ること', async () => {
    save('normal', 1111);
    save('normal-endless', 2222);
    await act(async () => { render(<RankingOverlay onClose={jest.fn()} />); });
    expect(screen.getByText(/1,111/)).toBeInTheDocument();
    expect(screen.queryByText(/2,222/)).not.toBeInTheDocument();

    await act(async () => { fireEvent.click(screen.getByText('エンドレス')); });
    expect(screen.getByText(/2,222/)).toBeInTheDocument();
    expect(screen.queryByText(/1,111/)).not.toBeInTheDocument();
  });
});

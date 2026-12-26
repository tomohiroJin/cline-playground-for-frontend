import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { AchievementList } from './AchievementList';
import { saveUnlockedAchievements } from '../../infrastructure/storage/achievement-storage';
import { savePlayerRecord } from '../../infrastructure/storage/player-record-storage';
import { getUnlockState, saveUnlockState } from '../../infrastructure/storage/unlock-storage';

describe('実績と戦績の画面', () => {
  beforeEach(() => {
    localStorage.clear();
    savePlayerRecord({
      winStreak: 2, bestStreak: 4, itemTypes: ['split', 'speed', 'invisible', 'shield'],
      fields: { classic: { wins: 5, losses: 2 }, wide: { wins: 0, losses: 1 } },
      opponents: { rookie: { wins: 5, losses: 3 } },
      fastestWins: { 7: 125000, 3: 42000 },
    });
  });

  it('通算・連勝・最短勝利・フィールド別・相手別の戦績が出る', () => {
    render(<AchievementList onBack={jest.fn()} />);
    const panel = within(screen.getByRole('region', { name: '戦績' }));
    const valueOf = (label: string) => panel.getByText(label).nextSibling?.textContent;
    expect(valueOf('通算')).toBe('5勝 3敗');
    expect(valueOf('連勝')).toBe('今 2・最高 4');
    expect(valueOf('3点先取')).toBe('0:42');
    expect(valueOf('7点先取')).toBe('2:05');
    expect(valueOf('Original')).toBe('5勝 2敗');
    expect(valueOf('Bastion')).toBe('0勝 0敗');
    expect(valueOf('ソウタ')).toBe('5勝 3敗');
    expect(panel.queryByText(/数え始める前/)).toBeNull();
  });

  it('戦績を数え始める前の勝ちがあれば、その数を添える', () => {
    saveUnlockState({ ...getUnlockState(), totalWins: 12 });
    render(<AchievementList onBack={jest.fn()} />);
    expect(screen.getByText('ほかに、数え始める前の 7勝')).toBeInTheDocument();
  });

  it('まだ解除していない実績だけに、進み具合が出る', () => {
    const { unmount } = render(<AchievementList onBack={jest.fn()} />);
    expect(screen.getAllByText('今 2連勝')).toHaveLength(2);
    expect(screen.getByText('残り: Magnet・Big')).toBeInTheDocument();
    unmount();
    saveUnlockedAchievements(['streak_3', 'item_master']);
    render(<AchievementList onBack={jest.fn()} />);
    expect(screen.getAllByText('今 2連勝')).toHaveLength(1);
    expect(screen.queryByText('残り: Magnet・Big')).toBeNull();
  });
});

import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { AchievementToast } from './AchievementToast';
import { AchievementDefinition } from '../../domain/types';

describe('AchievementToast', () => {
  it('実績が空の場合は何も表示しない', () => {
    const { container } = render(
      <AchievementToast achievements={[]} />
    );
    expect(container.firstChild).toBeNull();
  });

  describe('表示の順番と回数', () => {
    const achievements: AchievementDefinition[] = ['一つ目', '二つ目'].map(name => ({
      id: name, name, description: 'テスト用', rarity: 'Bronze', check: () => true,
    }));
    const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

    beforeEach(() => { jest.useFakeTimers(); });
    afterEach(() => { jest.useRealTimers(); });

    it('実績を順番に1つずつ出し、出し終えたら完了を1回だけ知らせる', () => {
      const onComplete = jest.fn();
      render(<AchievementToast achievements={achievements} onComplete={onComplete} />);
      wait(0);
      expect(screen.getByText('一つ目')).toBeInTheDocument();
      expect(screen.queryByText('二つ目')).not.toBeInTheDocument();
      wait(500);
      expect(screen.getByText('二つ目')).toBeInTheDocument();
      wait(3000);
      expect(screen.queryByText('一つ目')).not.toBeInTheDocument();
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it('表示中に親が描き直されても、同じ実績を重ねて出さない', () => {
      const { rerender } = render(<AchievementToast achievements={achievements} onComplete={() => undefined} />);
      wait(100);
      // 親は描き直すたびに新しい関数を渡す
      rerender(<AchievementToast achievements={achievements} onComplete={() => undefined} />);
      wait(1000);
      expect(screen.getAllByText('一つ目')).toHaveLength(1);
      expect(screen.getAllByText('二つ目')).toHaveLength(1);
    });
  });
});

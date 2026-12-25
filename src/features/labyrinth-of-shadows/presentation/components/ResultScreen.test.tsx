import React from 'react';
import { render, screen, act, within } from '@testing-library/react';
import { ResultScreen } from './ResultScreen';
import { calculateScoreBreakdown } from '../../domain/services/scoring';

/** 物語の文が出そろい、結果が出るまで進める */
const showResult = (ui: React.ReactElement) => {
  render(ui);
  for (let i = 0; i < 4; i++) act(() => jest.advanceTimersByTime(1800));
  return within(screen.getByLabelText('スコアの内訳'));
};

describe('ResultScreen の内訳', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('脱出すると、項目ごとの加点・回数・倍率が読める', () => {
    const stats = { spotted: 2, hits: 0, stonesUsed: 3 };
    const breakdown = calculateScoreBreakdown({
      exploreScore: 1000, remainingTime: 60000, lives: 2, stats, multiplier: 1.5,
    });
    const details = showResult(
      <ResultScreen type="victory" onDone={jest.fn()} score={breakdown.total} time={40} stats={stats} breakdown={breakdown} />
    );
    const rows = details.getAllByRole('term').map(dt => `${dt.textContent} ${dt.nextElementSibling?.textContent}`);

    expect(rows).toEqual([
      '鍵など +1,000', '脱出 +500', '残り時間 +600', '残りライフ +200',
      '無傷 +300', '発見 2回 +300', '難易度の倍率 ×1.5', '使った小石 3個',
    ]);
  });

  test('脱出できなかったときは、加点を出さず回数だけを出す', () => {
    const details = showResult(
      <ResultScreen type="gameover" onDone={jest.fn()} score={100} stats={{ spotted: 1, hits: 5, stonesUsed: 0 }} />
    );
    expect(details.getAllByRole('definition').map(dd => dd.textContent)).toEqual(['1回', '5回', '0個']);
  });
});

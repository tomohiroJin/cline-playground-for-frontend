// 結果の画面のテスト

import React from 'react';
import { render, screen } from '@testing-library/react';
import type { RacerResult } from '../free-race/race-session';
import { ResultPanel, type ResultPanelProps } from './ResultPanel';

const racer = (overrides: Partial<RacerResult>): RacerResult => ({
  name: 'P1', color: '#f00', isCpu: false, isFinished: true,
  timeMs: 36_000, lapTimes: [12_000, 11_000, 13_000], fastestLapMs: 11_000, ...overrides,
});
const cpu = racer({ name: 'CPU', isCpu: true, timeMs: 37_100, lapTimes: [12_100, 12_200, 12_800], fastestLapMs: 12_100 });

const renderPanel = (results: ResultPanelProps['results'], highlights: ResultPanelProps['highlights'] = []) =>
  render(<ResultPanel results={results} highlights={highlights} bestTime={null} onRetry={() => {}} onOpenSettings={() => {}} />);
const rowText = (name: string) => screen.getByRole('rowheader', { name }).closest('tr')!.textContent;

describe('ResultPanel', () => {
  it('CPU に負けたら、両者のタイムと差を並べ、走り終えていないタイムに「約」を付ける', () => {
    const p1 = racer({ isFinished: false, timeMs: 40_300, lapTimes: [14_100, 13_300], fastestLapMs: 13_300 });
    renderPanel({ racers: [p1, cpu], winnerIndex: 1, gapMs: 3200 });
    expect(screen.getByRole('heading')).toHaveTextContent('CPU の勝ち');
    expect(screen.getByText('差 3.20秒')).toBeInTheDocument();
    expect(rowText('タイム')).toBe('タイム約 0:40.30:37.1');
    expect(rowText('最速ラップ')).toBe('最速ラップ0:13.30:12.1');
    expect(rowText('3周目')).toBe('3周目—0:12.8');
  });

  it('CPU に勝ったら「あなたの勝ち!」、2人対戦では勝った人の名前を出す', () => {
    const { unmount } = renderPanel({ racers: [racer({}), cpu], winnerIndex: 0, gapMs: 1100 });
    expect(screen.getByRole('heading')).toHaveTextContent('あなたの勝ち!');
    unmount();
    renderPanel({ racers: [racer({}), racer({ name: 'P2', timeMs: 35_000 })], winnerIndex: 1, gapMs: 1000 });
    expect(screen.getByRole('heading')).toHaveTextContent('P2 の勝ち!');
  });

  it('ソロでは差を出さない', () => {
    renderPanel({ racers: [racer({})], winnerIndex: 0, gapMs: null });
    expect(screen.getByRole('heading')).toHaveTextContent('FINISH!');
    expect(screen.queryByText(/^差/)).not.toBeInTheDocument();
    expect(rowText('タイム')).toBe('タイム0:36.0');
  });

  it('2人対戦のハイライトは、人ごとに分けて出す', () => {
    const summary = [{ type: 'overtake', count: 1, totalScore: 300 }] as const;
    renderPanel({ racers: [racer({}), racer({ name: 'P2' })], winnerIndex: 0, gapMs: 0 },
      [{ name: 'P1', summary }, { name: 'P2', summary }]);
    expect(screen.getByText(/P1 のハイライト/)).toBeInTheDocument();
    expect(screen.getByText(/P2 のハイライト/)).toBeInTheDocument();
  });
});

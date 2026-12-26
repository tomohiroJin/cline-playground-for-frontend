import React from 'react';
import { render, screen } from '@testing-library/react';
import { ChallengeBanner, DailyBanner } from './ModeBanner';

describe('ChallengeBanner', () => {
  it('始める前は、条件だけを示す', () => {
    render(<ChallengeBanner division={4} />);
    expect(screen.getByText('手数 100手以内')).toBeInTheDocument();
    expect(screen.getByText('時間 2分30秒以内')).toBeInTheDocument();
    expect(screen.getByText(/両方で金・片方で銀/)).toBeInTheDocument();
  });

  it('プレイ中は、残りの手数と時間を示す', () => {
    render(
      <ChallengeBanner division={4} progress={{ moves: 12, seconds: 70, completed: false }} />
    );
    expect(screen.getByText('手数 100手以内（残り 88手）')).toBeInTheDocument();
    expect(screen.getByText('時間 2分30秒以内（残り 1分20秒）')).toBeInTheDocument();
  });

  it('超えた条件と、達成した条件が分かる', () => {
    render(
      <ChallengeBanner division={4} progress={{ moves: 101, seconds: 150, completed: true }} />
    );
    expect(screen.getByText('手数 100手以内（超過）')).toBeInTheDocument();
    expect(screen.getByText('時間 2分30秒以内（達成）')).toBeInTheDocument();
  });
});

describe('DailyBanner', () => {
  it('出題日・難易度と、同じ配置に戻ることを示す', () => {
    render(<DailyBanner date="20261226" division={5} />);
    expect(screen.getByText('本日の一枚 2026/12/26・5×5')).toBeInTheDocument();
    expect(screen.getByText(/同じ配置から始まります/)).toBeInTheDocument();
  });
});

import React from 'react';
import { getDivisionStandard } from '../../domain/scoring/division-standard';
import { formatDuration } from '../utils/format-duration';
import { formatDateKey } from '../utils/date-key';
import { Banner, BannerHeading, Conditions, Condition } from './ModeBanner.styles';

export interface DailyBannerProps {
  /** 出題日（YYYYMMDD） */
  readonly date: string;
  readonly division: number;
}

/** 「本日の一枚」に挑戦中であることと、その決まりを示す */
export const DailyBanner: React.FC<DailyBannerProps> = ({ date, division }) => (
  <Banner data-testid="daily-banner">
    <BannerHeading>
      本日の一枚 {formatDateKey(date)}・{division}×{division}
    </BannerHeading>
    やり直しても、今日は同じ配置から始まります
  </Banner>
);

export interface ChallengeBannerProps {
  readonly division: number;
  /** 今の手数と経過時間。始める前は省く */
  readonly progress?: { readonly moves: number; readonly seconds: number; readonly completed: boolean };
}

/** 制限に対する今の状況（始める前は空） */
const describeRest = (
  limit: number,
  used: number | undefined,
  completed: boolean,
  format: (rest: number) => string
): string => {
  if (used === undefined) return '';
  if (used > limit) return '（超過）';
  return completed ? '（達成）' : `（残り ${format(limit - used)}）`;
};

/** 鑑定チャレンジのメダルの条件と、プレイ中は残りを示す */
export const ChallengeBanner: React.FC<ChallengeBannerProps> = ({ division, progress }) => {
  const { moves, seconds } = getDivisionStandard(division);
  const completed = progress?.completed ?? false;
  const formatMoves = (n: number): string => `${n.toLocaleString()}手`;

  return (
    <Banner data-testid="challenge-banner">
      <BannerHeading>
        鑑定チャレンジ {division}×{division}
      </BannerHeading>
      <Conditions>
        <Condition $missed={(progress?.moves ?? 0) > moves}>
          手数 {formatMoves(moves)}以内
          {describeRest(moves, progress?.moves, completed, formatMoves)}
        </Condition>
        <Condition $missed={(progress?.seconds ?? 0) > seconds}>
          時間 {formatDuration(seconds)}以内
          {describeRest(seconds, progress?.seconds, completed, formatDuration)}
        </Condition>
      </Conditions>
      両方で金・片方で銀・完成で銅
    </Banner>
  );
};

import React from 'react';
import type { ChallengeModifier } from '../../domain/daily-challenge';

/** 試合の画面で、この帯が使う高さ（px）。フィールドをその分だけ縮める */
export const DAILY_RULE_BADGE_HEIGHT = 26;

type DailyRuleBadgeProps = {
  modifiers: readonly ChallengeModifier[];
};

/** 試合中に、今日の特殊ルールを1行で見せる */
export const DailyRuleBadge: React.FC<DailyRuleBadgeProps> = ({ modifiers }) => (
  <p
    data-testid="daily-rule"
    style={{
      flexShrink: 0,
      height: `${DAILY_RULE_BADGE_HEIGHT - 6}px`,
      lineHeight: `${DAILY_RULE_BADGE_HEIGHT - 6}px`,
      margin: '0 0 6px',
      fontSize: '13px',
      fontWeight: 'bold',
      whiteSpace: 'nowrap',
      color: '#ffa500',
    }}
  >
    今日のルール: {modifiers.map(m => m.description).join('・')}
  </p>
);

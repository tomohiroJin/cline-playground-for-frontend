// ベストタイムの表示（メニューの上と、結果の画面で使う）

import React from 'react';
import type { BestTimes } from '../../application/use-cases/best-times';
import { formatTime } from '../../domain/shared/math-utils';

export interface BestTimeProps {
  /** 速さの設定の名前。記録は速さごとに分かれている */
  readonly speedLabel: string;
  readonly times: BestTimes;
}

export const BestTime: React.FC<BestTimeProps> = ({ speedLabel, times }) => (
  <div style={{ color: '#fbbf24', fontSize: '1rem', marginTop: '0.5rem', textAlign: 'center' }}>
    <div>Best（{speedLabel}）: {times.current > 0 ? formatTime(times.current) : '--:--.-'}</div>
    {times.legacy > 0 && (
      <div style={{ color: '#9ca3af', fontSize: '0.75rem' }}>
        以前の記録（速さの区別なし）: {formatTime(times.legacy)}
      </div>
    )}
  </div>
);

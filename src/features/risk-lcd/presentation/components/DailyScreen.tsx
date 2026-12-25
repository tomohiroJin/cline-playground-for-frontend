import React from 'react';
import type { DailyData } from '../../domain/types';
import { DAILY_LAST_STAGE, getDailyStageModifier } from '../../domain/daily-rng';
import { getDailyId } from '../../domain/seeded-random';
import {
  DailyLayer,
  DailyTitle,
  DailyDate,
  DailyModifier,
  DailyRule,
  DailyStatus,
  DailyAction,
} from './styles';

interface Props {
  active: boolean;
  dailyData: DailyData | null;
  /** 共有 URL のゴーストを再生するか（自己ベストより優先する） */
  hasSharedGhost?: boolean;
  onStart?: () => void;
  onBack?: () => void;
}

// デイリー条件表示画面
const DailyScreen: React.FC<Props> = ({ active, dailyData, hasSharedGhost, onStart, onBack }) => {
  const dailyId = getDailyId(new Date());
  // ST1 には修飾が付かないので、ST2（index 1）から並べる
  const stages = Array.from({ length: DAILY_LAST_STAGE }, (_, i) => i + 1);

  const ghostLabel = hasSharedGhost ? '共有された動き' : dailyData?.ghost ? '自己ベストの動き' : null;

  return (
    <DailyLayer $active={active}>
      <DailyTitle>★ DAILY CARTRIDGE ★</DailyTitle>
      <DailyDate>{dailyId}</DailyDate>

      <DailyModifier>
        TODAY&apos;S MODIFIER:
        {stages.map((stage) => {
          const mod = getDailyStageModifier(dailyId, stage);
          return (
            <div key={stage}>
              ST{stage + 1} {mod ? `${mod.nm}（${mod.ds}）` : '---'}
            </div>
          );
        })}
      </DailyModifier>

      <DailyRule>
        全員同じ条件：STANDARD・UNLOCK 効果なし
        <br />
        2回目からは自己ベストの動き（◇）と競える
      </DailyRule>

      {dailyData?.played ? (
        <DailyStatus>BEST: {dailyData.bestScore}</DailyStatus>
      ) : (
        <DailyStatus>PLAYED: ---</DailyStatus>
      )}

      {ghostLabel && (
        <DailyStatus>◇ ゴースト: {ghostLabel}</DailyStatus>
      )}

      <DailyAction $selected onClick={onStart}>
        ▶ START DAILY
      </DailyAction>
      <DailyAction onClick={onBack}>
        ◁ BACK
      </DailyAction>
    </DailyLayer>
  );
};

export default DailyScreen;

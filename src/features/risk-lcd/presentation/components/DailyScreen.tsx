import React from 'react';
import type { DailyData } from '../../domain/types';
import { getDailyStageModifier } from '../../domain/daily-rng';
import { getDailyId } from '../../domain/seeded-random';
import {
  DailyLayer,
  DailyTitle,
  DailyDate,
  DailyModifier,
  DailyStatus,
  DailyAction,
} from './styles';

interface Props {
  active: boolean;
  dailyData: DailyData | null;
  /** 最後のステージ（0-indexed） */
  lastStage: number;
  hasGhost?: boolean;
  onStart?: () => void;
  onBack?: () => void;
}

// デイリー条件表示画面
const DailyScreen: React.FC<Props> = ({ active, dailyData, lastStage, hasGhost, onStart, onBack }) => {
  const dailyId = getDailyId(new Date());
  // ST1 には修飾が付かないので、ST2（index 1）から並べる
  const stages = Array.from({ length: lastStage }, (_, i) => i + 1);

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

      {dailyData?.played ? (
        <DailyStatus>BEST: {dailyData.bestScore}</DailyStatus>
      ) : (
        <DailyStatus>PLAYED: ---</DailyStatus>
      )}

      {hasGhost && (
        <DailyStatus>◇ ゴースト: ON</DailyStatus>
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

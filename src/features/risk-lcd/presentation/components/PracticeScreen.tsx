import React from 'react';
import { STG } from '../../domain/game-config';
import { practiceStageCount, type PracticeSetup } from '../../domain/practice';
import { PRACTICE_BACK, PRACTICE_MOD, PRACTICE_STAGE, PRACTICE_START } from '../ui-config';
import ListPanel from './ListPanel';
import { LiDesc, LiName, ListItem } from './styles';

interface Props {
  active: boolean;
  selectedIndex: number;
  setup: PracticeSetup;
  /** 本番で到達したステージ（1-indexed。未プレイは 0） */
  bestStage: number;
  onItemClick: (index: number) => void;
}

/** ステージで増える仕掛けの説明 */
const describeStage = (stage: number): string => {
  const { cy, si, fk } = STG[stage];
  return [`${cy}サイクル`, si > 1 && '同時障害あり', fk && 'フェイクあり'].filter(Boolean).join('・');
};

// 練習モードの設定画面（ステージと修飾を選ぶ）
const PracticeScreen: React.FC<Props> = ({ active, selectedIndex, setup, bestStage, onItemClick }) => {
  const rows: Record<number, { nm: string; ds: string }> = {
    [PRACTICE_STAGE]: { nm: `STAGE ◀ ST${setup.stage + 1} ▶`, ds: describeStage(setup.stage) },
    [PRACTICE_MOD]: { nm: `修飾 ◀ ${setup.mod?.nm ?? 'なし'} ▶`, ds: setup.mod?.ds ?? '修飾を付けない' },
    [PRACTICE_START]: { nm: '▶ START', ds: 'スコアと PT は残りません' },
    [PRACTICE_BACK]: { nm: '◁ BACK', ds: 'タイトルへ戻る' },
  };

  return (
    <ListPanel
      active={active}
      title="PRACTICE"
      subtitle={`到達済みの ST1〜ST${practiceStageCount(bestStage)} から選べます`}
      footer="▲▼ 項目 ── ◀▶ 変更 ── ● 決定"
      selectedIndex={selectedIndex}
    >
      {Object.entries(rows).map(([key, { nm, ds }]) => (
        <ListItem key={key} $selected={Number(key) === selectedIndex} onClick={() => onItemClick(Number(key))}>
          <LiName>{nm}</LiName>
          <LiDesc>{ds}</LiDesc>
        </ListItem>
      ))}
    </ListPanel>
  );
};

export default PracticeScreen;

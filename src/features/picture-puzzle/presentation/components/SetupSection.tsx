import React from 'react';
import {
  SetupSection,
  StartButton,
} from '../PuzzlePage.styles';
import ThemeSelector from './ThemeSelector';
import DifficultySelector from './DifficultySelector';
import { themes } from '../../domain/theme/themes';
import { PuzzleRecord, ThemeId } from '../../domain/types';

/**
 * SetupSectionコンポーネントのプロパティの型定義
 */
export type SetupSectionProps = {
  handleImageSelect: (url: string, width: number, height: number) => void;
  handleDifficultyChange: (newDivision: number) => void;
  handleStartGame: () => void;
  imageUrl: string | null;
  originalImageSize: { width: number; height: number } | null;
  division: number;
  records: PuzzleRecord[];
  totalClears: number;
  /** 条件が変わる前に解放していたテーマ */
  keptThemeIds?: readonly ThemeId[];
  /** 開始ボタンの上に出す、遊び方ごとの案内 */
  banner?: React.ReactNode;
};

/**
 * SetupSectionコンポーネント
 */
export const SetupSectionComponent: React.FC<SetupSectionProps> = ({
  handleImageSelect,
  handleDifficultyChange,
  handleStartGame,
  imageUrl,
  originalImageSize,
  division,
  records,
  totalClears,
  keptThemeIds,
  banner,
}) => (
  <SetupSection>
    <ThemeSelector
      themes={themes}
      records={records}
      totalClears={totalClears}
      keptThemeIds={keptThemeIds}
      onImageSelect={handleImageSelect}
    />
    <DifficultySelector value={division} onChange={handleDifficultyChange} disabled={!imageUrl} />
    {banner}
    <StartButton onClick={handleStartGame} disabled={!imageUrl || !originalImageSize}>
      パズルを開始
    </StartButton>
  </SetupSection>
);

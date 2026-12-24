import React from 'react';
import {
  SetupSection,
  StartButton,
} from '../PuzzlePage.styles';
import ThemeSelector from './ThemeSelector';
import DifficultySelector from './DifficultySelector';
import { themes } from '../../domain/theme/themes';
import { PuzzleRecord } from '../../domain/types';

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
}) => (
  <SetupSection>
    <ThemeSelector
      themes={themes}
      records={records}
      totalClears={totalClears}
      onImageSelect={handleImageSelect}
    />
    <DifficultySelector value={division} onChange={handleDifficultyChange} disabled={!imageUrl} />
    <StartButton onClick={handleStartGame} disabled={!imageUrl || !originalImageSize}>
      パズルを開始
    </StartButton>
  </SetupSection>
);

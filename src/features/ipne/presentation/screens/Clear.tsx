/**
 * クリア画面・ゲームオーバー画面コンポーネント
 */
import React from 'react';
import {
  Overlay,
  GameOverTitle,
  GameOverButton,
  ResultContainer,
  ResultEpilogueTitle,
  ResultEpilogueText,
  ResultImage,
} from '../IpnePage.styles';

import { RunSummary } from './RunSummary';
import { RunResult } from '../../domain/services/run-result';
import { getGameOverText } from '../../domain/services/ending-service';
import { getGameOverImage } from '../services/ending-asset-provider';


/**
 * ゲームオーバー画面コンポーネント（MVP4拡張）
 */
export const GameOverScreen: React.FC<{
  onRetry: () => void;
  onBackToTitle: () => void;
  result: RunResult;
}> = ({ onRetry, onBackToTitle, result }) => {
  const gameOverText = getGameOverText();
  const gameOverImage = getGameOverImage();

  return (
    <Overlay>
      <ResultContainer>
        <GameOverTitle>GAME OVER</GameOverTitle>
        <RunSummary result={result} />
        <ResultEpilogueTitle>{gameOverText.title}</ResultEpilogueTitle>
        <ResultEpilogueText>{gameOverText.text}</ResultEpilogueText>
        <ResultImage src={gameOverImage} alt="ゲームオーバー" />
        <GameOverButton onClick={onRetry}>リトライ</GameOverButton>
        <GameOverButton onClick={onBackToTitle}>タイトルへ</GameOverButton>
      </ResultContainer>
    </Overlay>
  );
};

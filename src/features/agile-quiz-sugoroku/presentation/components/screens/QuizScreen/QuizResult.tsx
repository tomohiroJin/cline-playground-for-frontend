/**
 * クイズ結果表示コンポーネント
 * 正解/不正解のフィードバック、コンボエフェクト、解説
 */
import React, { useState } from 'react';
import type { Question, GameStats } from '../../../../domain/types';
import { COLORS } from '../../../../domain/constants';
import { AQS_IMAGES } from '../../../images';
import { ScoreFloat } from '../../ScoreFloat';
import { ComboEffect } from '../../ComboEffect';
import {
  ResultBanner,
  BannerMessage,
  BannerExplain,
  Button,
  HotkeyHint,
} from '../../../styles';

interface QuizResultProps {
  quiz: Question;
  selectedAnswer: number;
  stats: GameStats;
  scoreText: string;
  isComboBreak: boolean;
  /** 正解の見返りに減った負債（見返りがあるときだけ） */
  repaidDebt?: number;
  /** 緊急対応を外して増えた負債（外したときだけ） */
  addedDebt?: number;
  onNext: () => void;
  /** 次へボタンのラベル */
  nextButtonLabel: string;
}

/** フィードバック画像を選択する */
function getFeedbackImage(selectedAnswer: number, correctAnswer: number): string {
  if (selectedAnswer === -1) return AQS_IMAGES.feedback.timeup;
  if (selectedAnswer === correctAnswer) return AQS_IMAGES.feedback.correct;
  return AQS_IMAGES.feedback.incorrect;
}

/** フィードバックメッセージを選択する */
function getFeedbackMessage(selectedAnswer: number, correctAnswer: number): string {
  if (selectedAnswer === -1) return '⏱️ TIME UP';
  if (selectedAnswer === correctAnswer) return '✓ CORRECT';
  return '✗ INCORRECT';
}

/**
 * 回答後の結果表示
 */
export const QuizResult: React.FC<QuizResultProps> = ({
  quiz,
  selectedAnswer,
  stats,
  scoreText,
  isComboBreak,
  repaidDebt,
  addedDebt,
  onNext,
  nextButtonLabel,
}) => {
  const [imgError, setImgError] = useState(false);
  const isCorrect = selectedAnswer === quiz.answer;

  return (
    <div>
      <ResultBanner $ok={isCorrect}>
        <div style={{ position: 'relative', display: 'inline-block' }}>
          {!imgError && (
            <img
              src={getFeedbackImage(selectedAnswer, quiz.answer)}
              alt=""
              aria-hidden="true"
              onError={() => setImgError(true)}
              style={{
                width: 48, height: 48, borderRadius: '50%', objectFit: 'cover',
                marginBottom: 8, border: '2px solid white',
              }}
            />
          )}
          {scoreText && isCorrect && (
            <ScoreFloat text={scoreText} color={COLORS.green} />
          )}
        </div>
        <BannerMessage>
          {getFeedbackMessage(selectedAnswer, quiz.answer)}
        </BannerMessage>
        {repaidDebt !== undefined && (
          <div style={{ marginTop: 6, fontSize: 12, color: COLORS.orange }}>
            🧹 緊急対応に成功！ 負債を最大{repaidDebt}pt 返済
          </div>
        )}
        {addedDebt !== undefined && (
          <div style={{ marginTop: 6, fontSize: 12, color: COLORS.orange }}>
            🚨 障害が長引き、負債が{addedDebt}pt 増えた
          </div>
        )}
        {isCorrect && stats.combo >= 2 && (
          <div style={{ marginTop: 6 }}>
            <ComboEffect combo={stats.combo} />
          </div>
        )}
        {isComboBreak && (
          <div style={{ marginTop: 6 }}>
            <ComboEffect combo={0} isBreak />
          </div>
        )}
        {quiz.explanation && (
          <BannerExplain $color={isCorrect ? COLORS.green : COLORS.red}>
            💡 {quiz.explanation}
          </BannerExplain>
        )}
      </ResultBanner>
      <div style={{ textAlign: 'right' }}>
        <Button onClick={onNext}>
          {nextButtonLabel}
          <HotkeyHint>[Enter]</HotkeyHint>
        </Button>
      </div>
    </div>
  );
};

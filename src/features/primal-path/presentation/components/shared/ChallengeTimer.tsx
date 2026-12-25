/**
 * チャレンジの残り時間表示
 */
import React from 'react';
import { TimerDisplay } from '../../styles';

/** この秒数以下で強調する */
const URGENT_SECONDS = 60;

/** 秒を mm:ss 形式にフォーマット */
const formatTime = (s: number): string => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, '0')}`;
};

interface Props {
  remaining: number;
  /** 画面の右上に重ねて表示する（戦闘以外の画面用） */
  floating?: boolean;
}

export const ChallengeTimer: React.FC<Props> = ({ remaining, floating }) => (
  <TimerDisplay $urgent={remaining <= URGENT_SECONDS} $floating={floating}>⏱️ {formatTime(remaining)}</TimerDisplay>
);

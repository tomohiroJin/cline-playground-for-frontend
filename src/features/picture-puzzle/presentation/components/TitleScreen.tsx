import React, { useEffect, useRef } from 'react';
import styled, { keyframes } from 'styled-components';
import { SetupSection, StartButton } from '../PuzzlePage.styles';
import { ArtFrame } from './ArtFrame';
import { galleryTokens } from '../gallery-theme';
import { DailyStatus } from '../../application/use-cases/get-daily-status';
import { PuzzleImage } from '../../domain/types';
import { formatElapsedTime } from '../utils/format-elapsed-time';

const fadeIn = keyframes`
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: translateY(0); }
`;

const Hero = styled(ArtFrame)`
  width: 180px;
  margin: 0 auto 22px;
  animation: ${fadeIn} 0.8s ease-out;
`;

/** ヒーロー額の中身。絵を読み込むまでは静かなグラデ面を見せる */
const HeroArt = styled.div`
  aspect-ratio: 1;
  background: linear-gradient(135deg, ${galleryTokens.sage}, ${galleryTokens.gold});
`;

const HeroImage = styled.img`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

const HeroCaption = styled.div`
  padding-top: 6px;
  color: ${galleryTokens.sub};
  font-size: 0.7rem;
  text-align: center;
`;

const Title = styled.h1`
  font-family: Georgia, 'Times New Roman', 'Yu Mincho', serif;
  font-size: 2.4rem;
  letter-spacing: 0.14em;
  margin: 0 0 8px;
  color: ${galleryTokens.ink};
  animation: ${fadeIn} 0.8s ease-out;
`;

const Kicker = styled.p`
  font-size: 0.72rem;
  letter-spacing: 0.34em;
  text-transform: uppercase;
  color: ${galleryTokens.sub};
  margin: 0 0 24px;
  animation: ${fadeIn} 0.8s ease-out 0.3s both;
`;

const EnterButton = styled(StartButton)`
  animation: ${fadeIn} 0.8s ease-out 0.6s both;
`;

/** 収蔵目録（コレクション画面）への導線ボタン */
const SecondaryButton = styled.button`
  display: block;
  margin: 14px auto 0;
  min-height: 44px;
  background: transparent;
  border: none;
  color: ${galleryTokens.sub};
  font-size: 0.78rem;
  letter-spacing: 0.12em;
  cursor: pointer;
  text-decoration: underline;
  animation: ${fadeIn} 0.8s ease-out 0.9s both;

  &:hover {
    color: ${galleryTokens.goldText};
  }

  &:focus-visible {
    outline: 2px solid ${galleryTokens.ink};
    outline-offset: 2px;
  }
`;

/** 「本日の一枚」の状況（挑戦済みかどうか・成績・連続日数） */
const DailyNote = styled.p`
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.6;
  color: ${galleryTokens.sub};
  text-align: center;
  animation: ${fadeIn} 0.8s ease-out 0.9s both;
`;

const DailyDone = styled.span`
  display: block;
  color: ${galleryTokens.goldText};
  font-weight: bold;
`;

const DailyStatusNote: React.FC<{ status: DailyStatus }> = ({ status }) => {
  const { puzzle, record, streak } = status;
  return (
    <DailyNote data-testid="daily-status">
      {puzzle.title}・{puzzle.division}×{puzzle.division}
      {record && (
        <DailyDone>
          挑戦済み {record.bestRank}・{record.bestScore.toLocaleString()}pts・
          {formatElapsedTime(record.bestTime)}・{record.bestMoves}手
        </DailyDone>
      )}
      {streak > 0 && (
        <DailyDone>
          {record ? `連続 ${streak}日` : `連続 ${streak}日。今日解くと ${streak + 1}日`}
        </DailyDone>
      )}
    </DailyNote>
  );
};

type TitleScreenProps = {
  onStart: () => void;
  onDebugActivate: () => void;
  onOpenCollection: () => void;
  onStartDaily: () => void;
  onStartChallenge: () => void;
  /** 「本日の一枚」の状況 */
  dailyStatus?: DailyStatus;
  /** 最後に収蔵した作品 */
  latestArtwork?: PuzzleImage;
};

const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  onDebugActivate,
  onOpenCollection,
  onStartDaily,
  onStartChallenge,
  dailyStatus,
  latestArtwork,
}) => {
  // 額に飾る絵。自分の収蔵品を優先し、まだ無ければ本日の一枚を見せる
  const heroArtwork = latestArtwork
    ? { filename: latestArtwork.filename, title: latestArtwork.alt, caption: '最近の収蔵品' }
    : dailyStatus && { ...dailyStatus.puzzle, caption: '本日の作品' };
  const bufferRef = useRef('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      bufferRef.current = (bufferRef.current + e.key).slice(-3);
      if (bufferRef.current === 'jin') {
        onDebugActivate();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onDebugActivate]);

  return (
    <SetupSection>
      <Hero>
        <HeroArt>
          {heroArtwork && (
            <HeroImage src={`/images/default/${heroArtwork.filename}`} alt={heroArtwork.title} />
          )}
        </HeroArt>
        {heroArtwork && <HeroCaption>{heroArtwork.caption}</HeroCaption>}
      </Hero>
      <Title>ピクチャーパズル</Title>
      <Kicker>Your Private Gallery</Kicker>
      <EnterButton onClick={onStart}>入館する</EnterButton>
      <SecondaryButton onClick={onStartDaily}>本日の一枚</SecondaryButton>
      {dailyStatus && <DailyStatusNote status={dailyStatus} />}
      <SecondaryButton onClick={onStartChallenge}>鑑定チャレンジ</SecondaryButton>
      <SecondaryButton onClick={onOpenCollection}>収蔵目録を見る</SecondaryButton>
    </SetupSection>
  );
};

export default TitleScreen;

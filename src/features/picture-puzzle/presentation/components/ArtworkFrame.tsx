import React from 'react';
import { ArtFrame } from './ArtFrame';
import { ArtworkStatus } from '../../domain/collection/types';
import { FrameFigure, Thumb, EmptySlot, Caption, Rank, Detail, Achievement } from './ArtworkFrame.styles';
import { MEDAL_TEXT } from '../utils/medal-text';
import { formatElapsedTime } from '../utils/format-elapsed-time';

export interface ArtworkFrameProps {
  readonly artwork: ArtworkStatus;
}

/** 収蔵目録の作品1点。収蔵済みは額装画像＋鑑定評価、未収蔵は空フレーム */
const ArtworkFrame: React.FC<ArtworkFrameProps> = ({ artwork }) => (
  <FrameFigure>
    <ArtFrame>
      {artwork.isCollected ? (
        <Thumb src={`/images/default/${artwork.filename}`} alt={artwork.title} />
      ) : (
        <EmptySlot>未収蔵</EmptySlot>
      )}
    </ArtFrame>
    <Caption>
      {artwork.isCollected ? (
        <>
          {artwork.bestRank && <Rank>{artwork.bestRank}</Rank>}
          <Detail>
            {`${artwork.bestScore.toLocaleString()}pts`}
            {artwork.bestTime !== undefined && ` ・ ${formatElapsedTime(artwork.bestTime)}`}
            {artwork.bestMoves !== undefined && ` ・ ${artwork.bestMoves}手`}
          </Detail>
          <Detail>
            達成{' '}
            {artwork.achievements.map(({ division, rank }) => (
              <Achievement key={division}>
                {division}×{division} {rank}
              </Achievement>
            ))}
          </Detail>
          {artwork.medals.length > 0 && (
            <Detail>
              鑑定メダル{' '}
              {artwork.medals
                .map(m => `${MEDAL_TEXT[m.medal]} ${m.division}×${m.division}`)
                .join('・')}
            </Detail>
          )}
        </>
      ) : (
        artwork.title
      )}
    </Caption>
  </FrameFigure>
);

export default ArtworkFrame;

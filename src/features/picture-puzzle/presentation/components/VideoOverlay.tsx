import React from 'react';
import { VideoOverlayContainer, VideoPlayer, CloseButton } from './PuzzleBoard.styles';

type VideoOverlayProps = {
  videoUrl: string;
  onClose: () => void;
};

/** 完成した絵が動く動画。音の付いた動画もあるので、必ず消音で始める */
const VideoOverlay: React.FC<VideoOverlayProps> = ({ videoUrl, onClose }) => (
  <VideoOverlayContainer>
    <VideoPlayer
      src={videoUrl}
      title="動く絵"
      autoPlay
      muted
      playsInline
      controls
      onEnded={onClose}
    />
    <CloseButton onClick={onClose} title="動画を閉じる">
      ✕
    </CloseButton>
  </VideoOverlayContainer>
);

export default VideoOverlay;

import styled, { keyframes } from 'styled-components';
import IconButton from './IconButton';
import { MAX_BOARD_WIDTH } from '../../domain/constants';

/** 元の画像の大きさ。盤面の縦横比と、拡大しすぎない上限に使う */
type ImageSizeProps = { $imageWidth: number; $imageHeight: number };

/** 盤面の上（余白・額縁）と下（状況の表示）に残す高さ（px）。案内を出す遊び方では GameSection が広げる */
const VERTICAL_RESERVE = 'var(--board-vertical-reserve, 90px)';
/** 画面がどれだけ低くても、これより小さくはしない幅（px） */
const MIN_BOARD_WIDTH = 200;

/** 画面の高さに収まる盤面の幅 */
const boardWidth = (viewportHeight: string, { $imageWidth, $imageHeight }: ImageSizeProps) => `max(
    ${MIN_BOARD_WIDTH}px,
    min(
      ${Math.min(MAX_BOARD_WIDTH, $imageWidth)}px,
      calc((${viewportHeight} - ${VERTICAL_RESERVE}) * ${$imageWidth / $imageHeight})
    )
  )`;

export const BoardContainer = styled.div<ImageSizeProps>`
  /* 高さに収まる幅を基準にし、横に入りきらなければ額縁の内側いっぱいまで縮む */
  width: ${props => boardWidth('100vh', props)};
  width: ${props => boardWidth('100dvh', props)};
  max-width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 20px;
`;

export const Board = styled.div<ImageSizeProps & { $completed?: boolean }>`
  position: relative;
  box-sizing: border-box;
  width: 100%;
  aspect-ratio: ${props => props.$imageWidth} / ${props => props.$imageHeight};
  background-color: ${props => (props.$completed ? 'transparent' : '#f0f0f0')};
  border: 2px solid ${props => (props.$completed ? 'transparent' : '#ccc')};
  border-radius: ${props => (props.$completed ? '0' : '4px')};
  overflow: hidden;
  touch-action: none; /* タッチデバイスでのスクロールを防止 */
`;

export const BoardGrid = styled.div<{ division: number; $completed?: boolean }>`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: grid;
  grid-template-columns: repeat(${props => props.division}, 1fr);
  grid-template-rows: repeat(${props => props.division}, 1fr);
  pointer-events: none;
`;

export const GridCell = styled.div<{ $completed?: boolean }>`
  border: ${props => (props.$completed ? 'none' : '1px dashed rgba(0, 0, 0, 0.1)')};
`;

export const StatusBar = styled.div`
  display: grid;
  grid-template-columns: repeat(3, auto);
  justify-content: space-around;
  box-sizing: border-box;
  width: 100%;
  margin-top: 10px;
  padding: 8px 10px;
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  border-radius: 4px;
  gap: 4px;
`;

export const StatusItem = styled.div`
  font-size: 0.9rem;
  color: var(--text-primary);
  text-align: center;
  white-space: nowrap;
`;

export const HintToggleButton = styled.button<{ active: string }>`
  background-color: ${props => (props.active === 'true' ? 'var(--accent-color)' : 'var(--glass-bg)')};
  color: ${props => (props.active === 'true' ? '#fff' : 'var(--text-primary)')};
  padding: 8px 16px;
  border: 1px solid var(--glass-border);
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.3s;
  margin-top: 8px;
  width: 100%;

  &:hover {
    background-color: ${props => (props.active === 'true' ? 'var(--accent-color)' : 'rgba(255, 255, 255, 0.1)')};
    filter: ${props => (props.active === 'true' ? 'brightness(1.1)' : 'none')};
  }
`;

export const HintImage = styled.div<{ $imageUrl: string }>`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-image: url(${props => props.$imageUrl});
  background-size: 100% 100%;
  opacity: 0.3;
  pointer-events: none;
  z-index: 0;
`;

export const OverlayToggleButton = styled(IconButton)<{ active: string }>`
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 30;
`;

export const EyeIcon = styled.span`
  display: inline-block;
  width: 20px;
  height: 20px;
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
`;

export const VideoOverlayContainer = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.9);
  z-index: 30;
`;

export const VideoPlayer = styled.video`
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
`;

export const CloseButton = styled(IconButton)`
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 40;
`;

const completeImageFadeIn = keyframes`
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
`;

export const CompleteImage = styled.div<{ $imageUrl: string }>`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-image: url(${props => props.$imageUrl});
  background-size: 100% 100%;
  z-index: 3;
  animation: ${completeImageFadeIn} 0.5s ease-out 1.5s both;
  pointer-events: none;
`;

const confettiFall = keyframes`
  0% {
    opacity: 1;
    transform: translateY(0) rotate(0deg);
  }
  100% {
    opacity: 0;
    transform: translateY(200px) rotate(720deg);
  }
`;

export const ConfettiContainer = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 15;
`;

export const ConfettiPiece = styled.div<{
  $left: number;
  $delay: number;
  $duration: number;
  $color: string;
  $size: number;
}>`
  position: absolute;
  top: -10px;
  left: ${props => props.$left}%;
  width: ${props => props.$size}px;
  height: ${props => props.$size}px;
  background-color: ${props => props.$color};
  animation: ${confettiFall} ${props => props.$duration}s ease-out ${props => props.$delay}s forwards;
  border-radius: ${props => (props.$size > 6 ? '2px' : '50%')};
`;

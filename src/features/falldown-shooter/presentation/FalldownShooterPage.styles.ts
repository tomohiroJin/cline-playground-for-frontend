import styled, { keyframes, css, createGlobalStyle } from 'styled-components';
import { EFFECT } from '../domain/constants';

/** 画面シェイク用グローバルキーフレーム */
export const ShakeKeyframes = createGlobalStyle`
  @keyframes shake-2 {
    0%, 100% { transform: translate(0, 0); }
    25% { transform: translate(0, -2px); }
    50% { transform: translate(0, 2px); }
    75% { transform: translate(0, -2px); }
  }
  @keyframes shake-4 {
    0%, 100% { transform: translate(0, 0); }
    25% { transform: translate(-4px, 4px); }
    50% { transform: translate(4px, -4px); }
    75% { transform: translate(-4px, -4px); }
  }
  @keyframes shake-6 {
    0%, 100% { transform: translate(0, 0); }
    25% { transform: translate(-6px, 6px); }
    50% { transform: translate(6px, -6px); }
    75% { transform: translate(-6px, -6px); }
  }
  @keyframes shake-8 {
    0%, 100% { transform: translate(0, 0); }
    25% { transform: translate(-8px, 8px); }
    50% { transform: translate(8px, -8px); }
    75% { transform: translate(-8px, -8px); }
  }

  @keyframes line-flash {
    0% { background-color: transparent; }
    50% { background-color: rgba(255, 255, 255, 0.8); }
    100% { background-color: transparent; }
  }
`;

export const PageContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: linear-gradient(to bottom, #111827, #312e81);
  padding: 0.5rem;
  font-family: 'Inter', sans-serif;
  color: white;

  @media (max-width: 480px) {
    padding: 0.25rem;
    justify-content: flex-start;
  }
`;

export const Header = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
  flex-wrap: wrap;

  @media (max-width: 480px) {
    gap: 0.5rem;
    margin-bottom: 0.25rem;
    /* 左上のホームボタンを避ける */
    padding-left: 3rem;
  }
`;

export const Title = styled.h1`
  font-size: 1.125rem;
  font-weight: 700;
  color: white;

  /* 幅が狭いとホームボタンに重なるので、見た目だけ隠す（題名はスタート画面に出る） */
  @media (max-width: 480px) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
`;

export const IconButton = styled.button`
  padding: 0.125rem 0.5rem;
  background-color: #374151;
  border-radius: 0.25rem;
  font-size: 0.875rem;
  border: none;
  cursor: pointer;
  color: white;
  transition: background-color 0.2s;

  &:hover {
    background-color: #4b5563;
  }
`;

export const GameArea = styled.div<{ $width: number; $height: number }>`
  /* 枠線を外側に付ける。内側に入れると、右端と最下段のマスが枠の分だけ欠ける */
  box-sizing: content-box;
  position: relative;
  background-color: #1f2937;
  border: 4px solid #6366f1;
  border-radius: 0.5rem;
  overflow: hidden;
  width: ${props => props.$width}px;
  height: ${props => props.$height}px;

  @media (max-width: 480px) {
    border-width: 2px;
  }
`;

export const CellWrapper = styled.div<{
  $x: number;
  $y: number;
  $size: number;
  $color: string;
  $hasPower: boolean;
  $hard: boolean;
}>`
  position: absolute;
  left: ${props => props.$x * props.$size}px;
  top: ${props => props.$y * props.$size}px;
  width: ${props => props.$size - 1}px;
  height: ${props => props.$size - 1}px;
  background-color: ${props => props.$color};
  border: ${props => (props.$hard ? '3px double #f9fafb' : '1px solid #4b5563')};
  border-radius: 0.125rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  ${props =>
    props.$hasPower &&
    css`
      box-shadow: 0 0 8px ${props.$color};
    `}
`;

export const BulletWrapper = styled.div<{
  $x: number;
  $y: number;
  $size: number;
  $color: string;
  $pierce: boolean;
  $downshot: boolean;
}>`
  position: absolute;
  left: ${props => props.$x * props.$size + props.$size / 2 - 3}px;
  top: ${props => props.$y * props.$size + props.$size / 2 - 5}px;
  width: 6px;
  height: ${props => (props.$pierce ? 14 : 10)}px;
  background-color: ${props => props.$color};
  border-radius: 9999px;
  box-shadow: 0 0 6px ${props => props.$color};
  transform: ${props => (props.$downshot ? 'rotate(180deg)' : 'none')};
`;

export const PlayerWrapper = styled.div<{ $x: number; $y: number; $size: number }>`
  position: absolute;
  left: ${props => props.$x * props.$size}px;
  top: ${props => props.$y * props.$size}px;
  width: ${props => props.$size}px;
  height: ${props => props.$size}px;
  z-index: 10;
  filter: drop-shadow(0 0 4px cyan);
`;

export const OverlayContainer = styled.div`
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.88);

  /* 横向きのスマートフォンでは盤面が画面より高い。ボタンが画面の外へ出ないよう上に寄せる */
  @media (max-height: 480px) {
    align-items: flex-start;
  }
`;

export const RankingContainer = styled.div`
  position: fixed;
  inset: 0;
  z-index: 25;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.85);
`;

export const OverlayContent = styled.div`
  padding: 1rem;
  border-radius: 0.5rem;
  text-align: center;
  max-width: 90vw;

  @media (max-width: 480px) {
    padding: 0.75rem;
  }
`;

export const OverlayTitle = styled.h2<{ $color?: string }>`
  font-size: 1.125rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
  color: ${props => props.$color || 'white'};
`;

export const OverlayText = styled.p<{ $color?: string }>`
  font-size: 0.875rem;
  color: ${props => props.$color || '#d1d5db'};
  margin-bottom: 0.5rem;
`;

export const Button = styled.button<{ $variant?: 'primary' | 'secondary' }>`
  padding: 0.375rem 1rem;
  border-radius: 0.25rem;
  font-weight: 700;
  color: white;
  border: none;
  cursor: pointer;
  transition: background-color 0.2s;

  ${props =>
    props.$variant === 'secondary'
      ? css`
          background-color: #4b5563;
          &:hover {
            background-color: #6b7280;
          }
        `
      : css`
          background-color: #16a34a;
          &:hover {
            background-color: #22c55e;
          }
        `}
`;

export const ControlsContainer = styled.div`
  margin-top: 1rem;
  display: flex;
  gap: 1rem;
  justify-content: center;
  align-items: center;
  position: sticky;
  bottom: 0;
  padding: 0.5rem 0;

  @media (max-width: 480px) {
    margin-top: 0.5rem;
    gap: 0.75rem;
  }
`;

export const ControlBtn = styled.button<{ $variant?: 'fire' | 'default' }>`
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  color: white;
  cursor: pointer;
  user-select: none;
  -webkit-touch-callout: none;
  /* 長押し中に画面が動いたり、押した扱いが切れたりしないようにする */
  touch-action: none;
  transition: transform 0.1s, box-shadow 0.2s, border-color 0.2s;

  &:active {
    transform: scale(0.92);
  }

  ${props =>
    props.$variant === 'fire'
      ? css`
          width: 64px;
          height: 64px;
          border-radius: 50%;
          background: linear-gradient(135deg, #dc2626, #991b1b);
          border: 2px solid rgba(239, 68, 68, 0.7);
          box-shadow: 0 0 12px rgba(239, 68, 68, 0.4);
          &:hover {
            border-color: rgba(239, 68, 68, 1);
            box-shadow: 0 0 18px rgba(239, 68, 68, 0.6);
          }
          &:active {
            box-shadow: 0 0 24px rgba(239, 68, 68, 0.8);
          }
          @media (max-width: 480px) {
            width: 60px;
            height: 60px;
          }
        `
      : css`
          width: 56px;
          height: 56px;
          border-radius: 0.75rem;
          background: linear-gradient(135deg, #374151, #4b5563);
          border: 1px solid rgba(99, 102, 241, 0.5);
          &:hover {
            border-color: rgba(99, 102, 241, 1);
            box-shadow: 0 0 8px rgba(99, 102, 241, 0.4);
          }
          &:active {
            background: linear-gradient(135deg, #4b5563, #6b7280);
            box-shadow: 0 0 12px rgba(99, 102, 241, 0.6);
          }
          @media (max-width: 480px) {
            width: 52px;
            height: 52px;
          }
        `}
`;

export const DangerLine = styled.div<{ $top: number }>`
  position: absolute;
  left: 0;
  right: 0;
  top: ${props => props.$top}px;
  border-top: 2px dashed #ef4444;
  opacity: 0.5;
`;

export const Effect = styled.div`
  position: absolute;
`;

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: .5; }
`;

const ping = keyframes`
  75%, 100% { transform: scale(2); opacity: 0; }
`;

export const Laser = styled(Effect)<{ $x: number; $height: number; $size: number }>`
  left: ${props => props.$x * props.$size}px;
  top: 0;
  width: ${props => props.$size}px;
  height: ${props => props.$height}px;
  background-color: rgba(255, 215, 0, 0.7);
  box-shadow: 0 0 20px #ffd700;
  animation: ${pulse} 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
`;

export const Explosion = styled(Effect)<{ $x: number; $y: number; $size: number }>`
  border-radius: 9999px;
  left: ${props => (props.$x - 1) * props.$size}px;
  top: ${props => (props.$y - 1) * props.$size}px;
  width: ${props => props.$size * 3}px;
  height: ${props => props.$size * 3}px;
  background-color: rgba(255, 100, 0, 0.5);
  animation: ${ping} 1s cubic-bezier(0, 0, 0.2, 1) infinite;
`;

export const Blast = styled(Effect)`
  inset: 0;
  background-color: rgba(255, 99, 71, 0.5);
  animation: ${ping} 1s cubic-bezier(0, 0, 0.2, 1) infinite;
`;

const fadeOut = keyframes`
  from { opacity: 0.8; }
  to { opacity: 0; }
`;

export const DropTrail = styled(Effect)<{ $color: string }>`
  width: 4px;
  margin-left: -2px;
  transform-origin: 2px 0;
  border-radius: 9999px;
  background: linear-gradient(to bottom, transparent, ${props => props.$color});
  animation: ${fadeOut} ${EFFECT.dropTrail.duration}ms ease-out forwards;
`;

export const DropFlash = styled(Effect)`
  border-radius: 0.125rem;
  background-color: white;
  animation: ${fadeOut} ${EFFECT.dropTrail.duration}ms ease-out forwards;
`;

/** 次に当たるマスの枠。硬い殻の白い枠と見分けられるよう、自機と同じ水色にする */
export const ShotTarget = styled(Effect)`
  box-sizing: border-box;
  border: 2px solid #22d3ee;
  border-radius: 0.125rem;
  /* 水色のブロックの上でも枠が見えるよう、内側に暗い線を重ねる */
  box-shadow: 0 0 6px #22d3ee, inset 0 0 0 2px #111827;
`;

/** 落ちる先の影 */
export const ShotLanding = styled(Effect)<{ $color: string; $clearsLine: boolean }>`
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.125rem;
  font-size: 0.875rem;
  line-height: 1;
  color: #facc15;
  border: 2px ${props => (props.$clearsLine ? 'solid #facc15' : `dashed ${props.$color}`)};
  background-color: ${props => (props.$clearsLine ? 'rgba(250, 204, 21, 0.35)' : `${props.$color}40`)};
`;

export const SkillGaugeContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;

  @media (max-width: 480px) {
    /* 左上のホームボタンを避ける */
    padding-left: 3rem;
  }
`;

export const GaugeBar = styled.div`
  width: 6rem;
  height: 1rem;
  @media (max-width: 480px) {
    width: 4rem;
  }
  background-color: #374151;
  border-radius: 9999px;
  overflow: hidden;
  border: 1px solid #6b7280;
`;

export const GaugeFill = styled.div<{ $width: number; $isFull: boolean }>`
  height: 100%;
  width: ${props => props.$width}%;
  background-color: ${props => (props.$isFull ? '#facc15' : '#3b82f6')};
  transition: all 0.3s;
  ${props =>
    props.$isFull &&
    css`
      animation: ${pulse} 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
    `}
`;

export const SkillButtons = styled.div`
  display: flex;
  gap: 0.5rem;
`;

export const SkillBtn = styled.button<{ $color: string }>`
  min-width: 52px;
  height: 36px;
  border-radius: 0.5rem;
  font-weight: 700;
  color: #111827;
  border: none;
  cursor: pointer;
  background-color: ${props => props.$color};
  touch-action: manipulation;
  transition: transform 0.1s;

  &:disabled {
    cursor: default;
    color: #9ca3af;
    background-color: #374151;
    opacity: 0.7;
  }
  &:not(:disabled) {
    box-shadow: 0 0 10px ${props => props.$color};
  }
  &:active:not(:disabled) {
    transform: scale(0.95);
  }
`;

/** ステージ・ライン・点と、効いているパワーアップ。パワーアップの有無で高さが変わると盤面が動くので、高さを固定する */
export const HudRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 1.5rem;
  margin-bottom: 0.25rem;
`;

export const PowerIndicator = styled.div`
  display: flex;
  gap: 0.25rem;
`;

export const PowerBadge = styled.span<{ $color: string }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 1.75rem;
  padding: 1px 2px 2px;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  line-height: 1.2;
  background-color: ${props => props.$color};
`;

/** パワーアップの残り時間 */
export const PowerTimeBar = styled.span.attrs<{ $ratio: number }>(({ $ratio }) => ({
  style: { transform: `scaleX(${$ratio})` },
}))<{ $ratio: number }>`
  width: 100%;
  height: 3px;
  background-color: white;
  transform-origin: left;
`;

export const StatusBarContainer = styled.div`
  display: flex;
  gap: 0.5rem;
  color: white;
  font-size: 0.75rem;
  font-weight: 700;

  @media (max-width: 480px) {
    gap: 0.25rem;
    font-size: 0.625rem;
  }
`;

export const StatusBadge = styled.span<{ $color: string }>`
  background-color: ${props => props.$color};
  padding: 0.125rem 0.5rem;
  border-radius: 0.25rem;
`;

export const LandscapeLayout = styled.div`
  display: flex;
  gap: 1rem;
  align-items: flex-start;
`;

export const SidePanel = styled.div`
  /* 盤面に合わせて画面を下げても、操作ボタンを見える所に残す */
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
`;

export const HighScore = styled.div`
  font-size: 0.9rem;
  color: #fbbf24;
  margin-left: auto;
  margin-right: 1rem;
`;

export const DemoContainer = styled.div`
  position: absolute;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.96);
  cursor: pointer;
`;

export const DemoContent = styled.div`
  text-align: center;
  padding: 1.5rem;
  max-width: 24rem;
`;

export const DemoTitle = styled.h2`
  font-size: 1.5rem;
  font-weight: 700;
  color: #22d3ee;
  margin-bottom: 1rem;
  animation: ${pulse} 2s infinite;
`;

export const DemoDot = styled.div<{ $active: boolean }>`
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 9999px;
  background-color: ${props => (props.$active ? '#22d3ee' : '#4b5563')};
`;

export const ControlList = styled.dl`
  display: grid;
  grid-template-columns: auto auto auto;
  gap: 0.25rem 0.75rem;
  justify-content: center;
  margin-bottom: 0.75rem;
  font-size: 0.8rem;
  text-align: left;

  dt {
    color: #9ca3af;
  }
  dd {
    margin: 0;
    font-weight: 700;
  }
  small {
    color: #d1d5db;
    font-weight: 400;
  }
`;

export const StatList = styled.dl`
  display: grid;
  grid-template-columns: auto auto;
  gap: 0.125rem 1rem;
  justify-content: center;
  margin-bottom: 0.75rem;
  font-size: 0.8rem;
  text-align: left;

  dt {
    color: #9ca3af;
  }
  dd {
    margin: 0;
    font-weight: 700;
    text-align: right;
  }
`;

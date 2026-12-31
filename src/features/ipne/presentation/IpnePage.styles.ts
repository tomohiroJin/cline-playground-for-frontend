import styled, { keyframes } from 'styled-components';
import { DESK, DESK_SIDE, HUD } from './hud-theme';

// アニメーション定義
const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
`;

// ページコンテナ
export const PageContainer = styled.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  padding-top: 0;
  box-sizing: border-box;
  height: 100dvh;
  background: radial-gradient(circle at 40% 45%, #11161c 0%, #07090d 70%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: white;
  overflow: hidden;
  font-family: sans-serif;
`;

// オーバーレイ（タイトル/プロローグ/クリア画面用）
export const Overlay = styled.div<{ $bgImage?: string; $bgImageMobile?: string }>`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 50;
  background: ${props =>
    props.$bgImage
      ? `linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.6)), url(${props.$bgImage})`
      : 'rgba(0, 0, 0, 0.85)'};
  background-size: cover;
  background-position: center;
  animation: ${fadeIn} 0.5s ease-out;

  @media (max-width: 480px) {
    background: ${props =>
      props.$bgImageMobile
        ? `linear-gradient(rgba(0, 0, 0, 0.75), rgba(0, 0, 0, 0.75)), url(${props.$bgImageMobile})`
        : props.$bgImage
          ? `linear-gradient(rgba(0, 0, 0, 0.75), rgba(0, 0, 0, 0.75)), url(${props.$bgImage})`
          : 'rgba(0, 0, 0, 0.85)'};
    background-size: cover;
    background-position: center;
  }
`;

// タイトル関連
export const TitleContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
`;

export const StartButton = styled.button`
  padding: 1rem 2.5rem;
  font-size: 1.125rem;
  font-weight: bold;
  color: white;
  background: linear-gradient(#d98f45, #9c5420);
  border: none;
  border-radius: 0.75rem;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 4px 15px rgba(224, 140, 60, 0.4);

  &:hover {
    transform: scale(1.05);
    box-shadow: 0 6px 20px rgba(224, 140, 60, 0.6);
  }

  &:active {
    transform: scale(0.98);
  }
`;

// プロローグ関連
export const StoryText = styled.p<{ $active: boolean }>`
  color: white;
  margin-bottom: 1rem;
  transition: all 0.7s;
  font-size: ${props => (props.$active ? '1.5rem' : '1.125rem')};
  opacity: ${props => (props.$active ? 1 : 0.3)};
  text-shadow: ${props => (props.$active ? '0 0 30px rgba(255,255,255,0.5)' : 'none')};
  text-align: center;
  width: 100%;
  padding: 0 1rem;

  @media (max-width: 480px) {
    font-size: ${props => (props.$active ? '1.125rem' : '0.875rem')};
    padding: 0 0.5rem;
  }
`;

export const SkipButton = styled.button`
  padding: 0.75rem 1.5rem;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 0.5rem;
  color: white;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: rgba(255, 255, 255, 0.2);
  }
`;

// ゲーム画面関連
export const GameRegion = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  gap: 1rem;

  ${DESK} {
    padding-right: ${DESK_SIDE};
  }

  /* 縦画面では、上に体力と操作の列の場所を空けて戦場を上へ寄せる */
  @media (max-width: 480px) {
    padding-top: 8.75rem;
    gap: 0.5rem;
  }
`;

// キャンバスラッパー（コントロール領域を除いた残りスペースに収める）
export const CanvasWrapper = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  position: relative;

  @media (max-width: 480px) {
    align-items: flex-start;
  }
`;

export const Canvas = styled.canvas`
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  box-shadow: 0 0 40px rgba(0, 0, 0, 0.8);
`;

// 小地図（位置と大きさは mini-map-layout.ts が決める）
export const MiniMapCanvas = styled.canvas`
  position: absolute;
  z-index: 12;
  border-radius: 0.375rem;
  pointer-events: none;
`;

// モバイル操作用コントロール
export const ControlsContainer = styled.div`
  display: flex;
  justify-content: center;
  gap: 0.5rem;
  z-index: 10;
  padding: 0 1rem;
  flex-shrink: 0;

  ${DESK} {
    display: none;
  }

  @media (max-width: 480px) {
    padding-bottom: 0.75rem;
  }
`;

export const DPadContainer = styled.div`
  display: grid;
  grid-template-columns: repeat(3, clamp(2.75rem, 8vmin, 4rem));
  grid-template-rows: repeat(3, clamp(2.75rem, 8vmin, 4rem));
  gap: 0.25rem;
`;

export const DPadButton = styled.button<{ $direction: 'up' | 'down' | 'left' | 'right' }>`
  width: 100%;
  height: 100%;
  border-radius: 0.375rem;
  background: ${HUD.panel};
  border: 1px solid ${HUD.line};
  color: ${HUD.signal};
  font-size: clamp(1rem, 3vmin, 1.5rem);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  touch-action: none;
  transition: all 0.1s;

  grid-column: ${props => {
    if (props.$direction === 'left') return 1;
    if (props.$direction === 'right') return 3;
    return 2;
  }};

  grid-row: ${props => {
    if (props.$direction === 'up') return 1;
    if (props.$direction === 'down') return 3;
    return 2;
  }};

  &:active {
    background: rgba(255, 255, 255, 0.3);
    transform: scale(0.95);
  }
`;

export const AttackButton = styled.button<{ $ready: boolean }>`
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: ${props => (props.$ready ? 'radial-gradient(circle at 40% 30%, #d98f45, #7d3f18)' : 'rgba(255, 255, 255, 0.06)')};
  border: 1px solid ${HUD.lamp};
  color: white;
  font-size: clamp(0.65rem, 2vmin, 0.9rem);
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: ${props => (props.$ready ? 'pointer' : 'not-allowed')};
  user-select: none;
  touch-action: none;
  transition: all 0.1s;
  grid-column: 2;
  grid-row: 2;
  opacity: ${props => (props.$ready ? 1 : 0.5)};

  &:active {
    background: rgba(255, 255, 255, 0.3);
    transform: scale(0.95);
  }
`;

export const GameOverTitle = styled.h2`
  font-family: ${HUD.serif};
  letter-spacing: 0.12em;
  font-size: 2.5rem;
  font-weight: bold;
  color: #ef4444;
  margin-bottom: 1.5rem;
  text-shadow: 0 0 30px rgba(239, 68, 68, 0.5);
`;

export const GameOverButton = styled.button`
  padding: 0.9rem 2rem;
  font-size: 1rem;
  font-weight: bold;
  color: white;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 0.5rem;
  cursor: pointer;
  transition: all 0.2s;
  margin-bottom: 0.75rem;

  &:hover {
    transform: scale(1.03);
  }
`;

export const RetryButton = styled.button`
  padding: 1rem 2rem;
  font-size: 1rem;
  font-weight: bold;
  color: white;
  background: linear-gradient(to right, #10b981, #059669);
  border: none;
  border-radius: 0.5rem;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    transform: scale(1.05);
  }
`;

export const BackToTitleButton = styled.button`
  padding: 0.75rem 1.5rem;
  margin-top: 1rem;
  font-size: 0.875rem;
  color: #9ca3af;
  background: transparent;
  border: 1px solid #4b5563;
  border-radius: 0.5rem;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: rgba(75, 85, 99, 0.3);
    color: white;
  }
`;

// ===== MVP3: 職業選択画面 =====

export const ClassSelectContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rem;
  padding: 2rem;
  padding-top: 5rem;

  @media (min-width: 480px) {
    padding-top: 2rem;
  }

  @media (max-width: 480px) {
    padding-inline: 1rem;
  }
`;

export const ClassSelectTitle = styled.h2`
  font-family: ${HUD.serif};
  letter-spacing: 0.12em;
  font-size: 2rem;
  font-weight: bold;
  color: #ffb562;
  text-shadow: 0 0 20px rgba(255, 181, 98, 0.5);
  margin-bottom: 1rem;
`;

export const ClassCardsContainer = styled.div`
  display: flex;
  flex-direction: row;
  gap: 1.5rem;
  flex-wrap: wrap;
  justify-content: center;

  /* 狭い画面でも2枚を横に並べ、開始ボタンまで1画面に収める */
  @media (max-width: 480px) {
    flex-wrap: nowrap;
    gap: 0.75rem;
  }
`;

export const ClassCard = styled.button<{ $selected?: boolean; $classType: 'warrior' | 'thief' }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.5rem;
  width: 180px;
  background: ${props =>
    props.$selected
      ? props.$classType === 'warrior'
        ? 'rgba(220, 38, 38, 0.3)'
        : 'rgba(34, 197, 94, 0.3)'
      : 'rgba(255, 255, 255, 0.1)'};
  border: 2px solid ${props =>
    props.$selected
      ? props.$classType === 'warrior'
        ? '#dc2626'
        : '#22c55e'
      : 'rgba(255, 255, 255, 0.3)'};
  border-radius: 1rem;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    transform: scale(1.05);
    background: ${props =>
      props.$classType === 'warrior'
        ? 'rgba(220, 38, 38, 0.25)'
        : 'rgba(34, 197, 94, 0.25)'};
  }

  @media (max-width: 480px) {
    flex: 1;
    width: auto;
    padding: 1rem 0.5rem;
  }
`;

export const ClassName = styled.div`
  font-size: 1.25rem;
  font-weight: bold;
  color: white;
  margin-bottom: 0.5rem;
`;

export const ClassDescription = styled.div`
  font-size: 0.75rem;
  color: #9ca3af;
  text-align: center;
  line-height: 1.4;
`;

export const ClassStats = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-top: 0.75rem;
  font-size: 0.7rem;
  color: #d1d5db;
`;

export const ClassBestText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  margin-top: 0.5rem;
  color: #ffb562;
  font-size: 0.75rem;
`;

export const ClassSelectButton = styled.button<{ $disabled?: boolean }>`
  padding: 1rem 3rem;
  font-size: 1.125rem;
  font-weight: bold;
  color: white;
  background: ${props =>
    props.$disabled
      ? 'rgba(107, 114, 128, 0.5)'
      : 'linear-gradient(#d98f45, #9c5420)'};
  border: none;
  border-radius: 0.75rem;
  cursor: ${props => (props.$disabled ? 'not-allowed' : 'pointer')};
  transition: all 0.2s;
  box-shadow: ${props =>
    props.$disabled ? 'none' : '0 4px 15px rgba(224, 140, 60, 0.4)'};

  &:hover {
    transform: ${props => (props.$disabled ? 'none' : 'scale(1.05)')};
  }
`;

// ===== MVP3: レベルアップオーバーレイ =====

export const LevelUpOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.85);
  z-index: 100;
  animation: ${fadeIn} 0.3s ease-out;
`;

export const LevelUpTitle = styled.h2`
  font-family: ${HUD.serif};
  letter-spacing: 0.12em;
  font-size: 2rem;
  font-weight: bold;
  color: #ffb562;
  text-shadow: 0 0 30px rgba(255, 181, 98, 0.6);
  margin-bottom: 0.5rem;
`;

export const LevelUpSubtitle = styled.p`
  color: #9ca3af;
  font-size: 1rem;
  margin-bottom: 1.5rem;
`;

export const LevelUpChoicesContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: 100%;
  max-width: 320px;
  padding: 0 1rem;
`;

export const LevelUpChoice = styled.button<{ $disabled?: boolean }>`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.875rem 1rem;
  background: ${props =>
    props.$disabled ? 'rgba(107, 114, 128, 0.3)' : 'rgba(255, 255, 255, 0.1)'};
  border: 1px solid ${props =>
    props.$disabled ? 'rgba(107, 114, 128, 0.5)' : 'rgba(255, 255, 255, 0.3)'};
  border-radius: 0.5rem;
  cursor: ${props => (props.$disabled ? 'not-allowed' : 'pointer')};
  transition: all 0.2s;
  opacity: ${props => (props.$disabled ? 0.5 : 1)};

  &:hover {
    background: ${props =>
      props.$disabled ? 'rgba(107, 114, 128, 0.3)' : 'rgba(255, 255, 255, 0.2)'};
    transform: ${props => (props.$disabled ? 'none' : 'translateX(4px)')};
  }
`;

export const PerkChoice = styled(LevelUpChoice)`
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  border-color: #ffb562;
  text-align: left;
`;

export const PerkDescription = styled.span`
  color: #fde68a;
  font-size: 0.85rem;
`;

export const OwnedPerksText = styled.p`
  max-width: 20rem;
  margin: 1rem;
  color: #9ca3af;
  font-size: 0.8rem;
  text-align: center;
`;

export const LevelUpChoiceLabel = styled.span`
  color: white;
  font-weight: bold;
  font-size: 0.95rem;
`;

export const LevelUpChoiceValue = styled.span<{ $disabled?: boolean }>`
  color: ${props => (props.$disabled ? '#6b7280' : '#22c55e')};
  font-size: 0.85rem;
`;

// ===== MVP3: ステータス表示 =====

// ===== MVP4: ヘルプUI =====

export const HelpOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  background: rgba(0, 0, 0, 0.9);
  z-index: 200;
  animation: ${fadeIn} 0.2s ease-out;
  padding: 2rem;
  overflow-y: auto;
`;

export const HelpContainer = styled.div`
  /* 縦にあふれたときも先頭から読めるよう、中央寄せは余白で行う */
  margin: auto 0;
  max-width: 600px;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
`;

export const HelpTitle = styled.h2`
  font-family: ${HUD.serif};
  letter-spacing: 0.12em;
  font-size: 1.75rem;
  font-weight: bold;
  color: #ffb562;
  text-align: center;
  margin-bottom: 0.5rem;
`;

export const HelpSection = styled.div`
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0.5rem;
  padding: 1rem;
`;

export const HelpSectionTitle = styled.h3`
  font-size: 1rem;
  font-weight: bold;
  color: #60a5fa;
  margin-bottom: 0.75rem;
`;

export const HelpKeyList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
`;

export const HelpKeyItem = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;
`;

export const HelpKey = styled.kbd`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.5rem;
  padding: 0.25rem 0.5rem;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 0.25rem;
  font-family: monospace;
  font-size: 0.875rem;
  color: white;
`;

export const HelpKeyDescription = styled.span`
  color: #d1d5db;
  font-size: 0.875rem;
`;

export const HelpCloseButton = styled.button`
  padding: 0.75rem 2rem;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 0.5rem;
  color: white;
  font-size: 1rem;
  cursor: pointer;
  transition: all 0.2s;
  align-self: center;
  margin-top: 1rem;

  &:hover {
    background: rgba(255, 255, 255, 0.2);
  }
`;

export const HelpHint = styled.p`
  text-align: center;
  color: #6b7280;
  font-size: 0.75rem;
  margin-top: 0.5rem;
`;

// ===== チュートリアル・一時停止 =====

export const GuideText = styled.p`
  margin: 0.5rem 0;
  color: #e5e7eb;
  font-size: 1rem;
  line-height: 1.8;
  text-align: left;
`;

export const OverlayActions = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
`;

export const OverlayPrimaryButton = styled.button`
  min-width: 12rem;
  padding: 0.875rem 2rem;
  background: #b0642a;
  border: 1px solid #60a5fa;
  border-radius: 0.5rem;
  color: white;
  font-size: 1rem;
  font-weight: bold;
  cursor: pointer;

  &:hover {
    background: #1d4ed8;
  }
`;

// ===== MVP4: タイマー表示 =====

// ===== MVP4: リザルト画面 =====

export const ResultContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1rem;
  max-width: 500px;
  max-height: 100%;
  box-sizing: border-box;
  overflow-y: auto;
  padding: 2rem;

  @media (max-width: 480px) {
    max-width: 100%;
    padding: 1rem;
    padding-top: 1rem;
    gap: 0.5rem;
  }
`;

export const ResultRating = styled.div<{ $color: string }>`
  font-size: 5rem;
  font-weight: bold;
  color: ${props => props.$color};
  text-shadow: 0 0 40px ${props => props.$color}80;
  line-height: 1;

  @media (max-width: 480px) {
    font-size: 3rem;
  }
`;

export const ResultTime = styled.div`
  font-family: monospace;
  font-size: 2rem;
  color: white;
  margin-bottom: 0.5rem;

  @media (max-width: 480px) {
    font-size: 1.5rem;
  }
`;

export const ResultEpilogueTitle = styled.h3`
  font-family: ${HUD.serif};
  letter-spacing: 0.12em;
  font-size: 1.5rem;
  font-weight: bold;
  color: #ffb562;
  margin-bottom: 0.5rem;

  @media (max-width: 480px) {
    font-size: 1.125rem;
  }
`;

export const ResultEpilogueText = styled.p`
  color: #d1d5db;
  font-size: 1rem;
  line-height: 1.6;
  margin-bottom: 1rem;

  @media (max-width: 480px) {
    font-size: 0.875rem;
    line-height: 1.4;
  }
`;

export const ResultImage = styled.img`
  max-width: 300px;
  width: 100%;
  height: auto;
  border-radius: 0.5rem;
  margin-bottom: 1rem;
  box-shadow: 0 0 30px rgba(0, 0, 0, 0.5);

  @media (max-width: 480px) {
    max-width: 200px;
    margin-bottom: 0.5rem;
  }
`;

export const ResultVideo = styled.video`
  max-width: 300px;
  width: 100%;
  height: auto;
  border-radius: 0.5rem;
  margin-bottom: 1rem;
  box-shadow: 0 0 30px rgba(0, 0, 0, 0.5);

  @media (max-width: 480px) {
    max-width: 200px;
    margin-bottom: 0.5rem;
  }
`;

export const NewBestBadge = styled.div`
  background: linear-gradient(#d98f45, #9c5420);
  color: #1a1a2e;
  font-size: 0.875rem;
  font-weight: bold;
  padding: 0.25rem 0.75rem;
  border-radius: 1rem;
  animation: ${pulse} 1.5s ease-in-out infinite;

  @media (max-width: 480px) {
    font-size: 0.75rem;
    padding: 0.2rem 0.5rem;
  }
`;

// Sランク動画再生ボタン
export const VideoPlayButton = styled.button`
  padding: 0.75rem 1.5rem;
  font-size: 1rem;
  font-weight: bold;
  color: white;
  background: linear-gradient(#d98f45, #9c5420);
  border: none;
  border-radius: 0.5rem;
  cursor: pointer;
  transition: all 0.2s;
  margin-bottom: 1rem;
  box-shadow: 0 4px 15px rgba(255, 181, 98, 0.4);

  &:hover {
    transform: scale(1.05);
    box-shadow: 0 6px 20px rgba(255, 181, 98, 0.6);
  }

  &:active {
    transform: scale(0.98);
  }
`;

// ===== MVP5 音声設定UI =====

// 音声設定ボタン（タイトル画面用）
export const AudioSettingsButton = styled.button`
  position: fixed;
  top: 1rem;
  right: 1rem;
  width: 2.5rem;
  height: 2.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 0.5rem;
  color: white;
  font-size: 1.25rem;
  cursor: pointer;
  z-index: 60;
  transition: all 0.2s;

  &:hover {
    background: rgba(0, 0, 0, 0.7);
    border-color: rgba(255, 255, 255, 0.4);
  }
`;

// 音声設定パネル
export const AudioSettingsPanel = styled.div`
  position: fixed;
  top: 4rem;
  right: 1rem;
  width: 250px;
  background: rgba(15, 15, 35, 0.95);
  border: 1px solid rgba(224, 140, 60, 0.3);
  border-radius: 0.75rem;
  padding: 1rem;
  z-index: 60;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
`;

// 音声設定タイトル
export const AudioSettingsTitle = styled.h3`
  font-size: 1rem;
  font-weight: bold;
  color: white;
  margin-bottom: 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
`;

// 音量スライダーコンテナ
export const VolumeSliderContainer = styled.div`
  margin-bottom: 1rem;
`;

// 音量ラベル
export const VolumeLabel = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
`;

// 音量名
export const VolumeName = styled.span`
  color: #e5e7eb;
  font-size: 0.875rem;
`;

// 音量値
export const VolumeValue = styled.span`
  color: #9ca3af;
  font-size: 0.75rem;
`;

// スライダー
export const VolumeSlider = styled.input.attrs({ type: 'range' })`
  width: 100%;
  height: 6px;
  -webkit-appearance: none;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
  outline: none;

  &::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #d98f45;
    cursor: pointer;
    transition: background 0.2s;
  }

  &::-webkit-slider-thumb:hover {
    background: #9c5420;
  }

  &::-moz-range-thumb {
    width: 16px;
    height: 16px;
    border: none;
    border-radius: 50%;
    background: #d98f45;
    cursor: pointer;
  }
`;

// ミュートボタン
export const MuteButton = styled.button<{ $muted: boolean }>`
  width: 100%;
  padding: 0.75rem;
  background: ${props => props.$muted ? 'rgba(239, 68, 68, 0.2)' : 'rgba(34, 197, 94, 0.2)'};
  border: 1px solid ${props => props.$muted ? 'rgba(239, 68, 68, 0.4)' : 'rgba(34, 197, 94, 0.4)'};
  border-radius: 0.5rem;
  color: ${props => props.$muted ? '#ef4444' : '#22c55e'};
  font-size: 0.875rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: ${props => props.$muted ? 'rgba(239, 68, 68, 0.3)' : 'rgba(34, 197, 94, 0.3)'};
  }
`;

// タップして開始メッセージ（iOS対応）
export const TapToStartMessage = styled.div`
  position: absolute;
  bottom: 8rem;
  left: 50%;
  transform: translateX(-50%);
  padding: 1rem 2rem;
  background: rgba(0, 0, 0, 0.7);
  border: 1px solid rgba(224, 140, 60, 0.5);
  border-radius: 0.5rem;
  color: #e5e7eb;
  font-size: 1rem;
  text-align: center;
  animation: ${pulse} 2s ease-in-out infinite;
  z-index: 55;
`;

// ===== MVP6: 鍵システムUI =====

// 職業選択画面の画像
export const ClassImage = styled.img`
  width: 80px;
  height: 80px;
  object-fit: contain;
  margin-bottom: 0.5rem;
  border-radius: 0.5rem;

  @media (max-width: 480px) {
    width: 60px;
    height: 60px;
  }
`;

// ===== レベルアップポイント制UI =====

// レベルアップオーバーレイの閉じるボタン
export const LevelUpCloseButton = styled.button`
  margin-top: 1rem;
  padding: 0.75rem 2rem;
  background: rgba(107, 114, 128, 0.3);
  border: 1px solid rgba(107, 114, 128, 0.5);
  border-radius: 0.5rem;
  color: #9ca3af;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: rgba(107, 114, 128, 0.4);
    color: white;
  }
`;

// 残りポイント表示
export const RemainingPointsText = styled.p`
  color: #ffb562;
  font-size: 0.875rem;
  margin-top: 0.5rem;
`;


// ============================================================================
// Deep Sea Interceptor - スタイル定義
// ============================================================================

import styled, { keyframes, css, createGlobalStyle } from 'styled-components';

/** 画面振動アニメーション */
const shakeAnimation = keyframes`
  0%, 100% { transform: translate(0, 0); }
  25% { transform: translate(-3px, 2px); }
  50% { transform: translate(3px, -2px); }
  75% { transform: translate(-2px, -3px); }
`;

export const PageContainer = styled.div`
  position: relative;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  background-color: #000;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden;
  user-select: none;
`;

/** 舞台が画面で占める場所。中の StageCanvas を拡大縮小して、ちょうど収める */
export const StageFrame = styled.div`
  flex: none;
  position: relative;
`;

/** 舞台の座標（幅 800）で描く場所。倍率は style の transform で渡す */
export const StageCanvas = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 800px;
  transform-origin: 0 0;
  touch-action: none;
`;

/** プレイ画面の舞台（800×1000） */
export const StyledGameContainer = styled.div<{ $shake?: boolean }>`
  width: 800px;
  height: 1000px;
  background: #000;
  position: relative;
  overflow: hidden;
  font-family: sans-serif;
  box-shadow: 0 0 20px rgba(0, 100, 200, 0.3);
  user-select: none;
  touch-action: none;
  ${props => props.$shake && css`animation: ${shakeAnimation} 0.1s linear infinite;`}
`;

/** タイトルと結果の画面。文字を縮めず、収まらないときは縦に動かして見る */
export const MenuContainer = styled.div`
  width: 100%;
  max-width: 800px;
  height: 100%;
  max-height: 1000px;
  overflow-y: auto;
  font-family: sans-serif;
  box-shadow: 0 0 20px rgba(0, 100, 200, 0.3);
`;

export const FullScreenOverlay = styled.div<{ $bg: string }>`
  box-sizing: border-box;
  width: 100%;
  min-height: 100%;
  padding: 24px 0;
  background: ${props => props.$bg};
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #6ac;
`;

export const GameTitle = styled.h1`
  font-size: clamp(34px, 9vw, 48px);
  font-weight: bold;
  text-shadow: 0 0 20px #0af;
  margin: 0 0 12px;
`;

export const GameSubTitle = styled.p`
  font-size: 18px;
  opacity: 0.7;
  margin: 0 0 clamp(16px, 3vh, 40px);
`;

export const InfoBox = styled.div`
  box-sizing: border-box;
  background: rgba(0, 30, 60, 0.6);
  padding: 12px 16px;
  border-radius: 12px;
  margin-top: 24px;
  width: 80%;
`;

export const Button = styled.button<{ $primary?: boolean }>`
  padding: 18px 60px;
  font-size: 22px;
  background: ${props => (props.$primary ? 'linear-gradient(180deg,#2a6a9a,#1a4a6a)' : '#633')};
  border: 2px solid ${props => (props.$primary ? '#4a9acf' : '#966')};
  border-radius: 25px;
  color: #fff;
  cursor: pointer;
  font-weight: bold;
  margin-top: ${props => (props.$primary ? '0' : '15px')};
  &:hover {
    transform: scale(1.05);
  }
`;

/** 重ねた窓や補助の操作に使う、小さめのボタン */
export const SmallButton = styled.button<{ $primary?: boolean }>`
  min-height: 44px;
  padding: 8px 24px;
  font-size: 16px;
  font-weight: bold;
  color: #fff;
  background: ${props => (props.$primary ? 'linear-gradient(180deg,#2a6a9a,#1a4a6a)' : 'rgba(0, 30, 60, 0.8)')};
  border: 2px solid ${props => (props.$primary ? '#4a9acf' : '#457')};
  border-radius: 22px;
  cursor: pointer;
`;

/** プレイ画面の左上の情報とボタンを置く層。小さい画面では拡大して読めるようにする */
export const HudLayer = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
  pointer-events: none;
  z-index: 40;
`;

export const PauseButton = styled.button`
  position: absolute;
  top: 88px;
  left: 16px;
  width: 60px;
  height: 60px;
  font-size: 20px;
  color: #cef;
  background: rgba(0, 30, 60, 0.45);
  border: 2px solid rgba(100, 170, 220, 0.5);
  border-radius: 12px;
  cursor: pointer;
  pointer-events: auto;
`;

export const DialogBackdrop = styled.div`
  position: absolute;
  inset: 0;
  z-index: 200;
  display: flex;
  overflow-y: auto;
  padding: 16px;
  background: rgba(0, 5, 15, 0.8);
  font-family: sans-serif;
  color: #cde;
`;

export const DialogPanel = styled.div`
  box-sizing: border-box;
  width: 100%;
  max-width: 560px;
  margin: auto;
  padding: 20px;
  background: #0a1a2a;
  border: 2px solid #357;
  border-radius: 12px;
`;

export const DialogTitle = styled.h2`
  margin: 0 0 12px;
  font-size: 24px;
  text-align: center;
  color: #6cf;
`;

export const DialogActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
`;

export const HelpHeading = styled.h3`
  margin: 18px 0 6px;
  font-size: 15px;
  color: #8ac;
`;

export const HelpTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  line-height: 1.5;
  text-align: left;
  color: #cde;

  th,
  td {
    padding: 4px 8px 4px 0;
    vertical-align: top;
    font-weight: normal;
  }

  th {
    white-space: nowrap;
    color: #8ac;
  }
`;

/** アイテムの印（プレイ中と同じ色と文字） */
export const ItemMark = styled.span<{ $color: string }>`
  display: inline-block;
  width: 26px;
  height: 26px;
  line-height: 26px;
  border-radius: 50%;
  text-align: center;
  font-weight: bold;
  color: #fff;
  text-shadow: 0 0 3px #000, 0 0 3px #000;
  background: ${props => props.$color};
`;

/** グローバルアニメーション定義（WARNING演出等） */
export const GameGlobalStyles = createGlobalStyle`
  @keyframes warningPulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.1); opacity: 0.7; }
  }
  @keyframes warningBorder {
    0%, 100% { border-color: rgba(255,0,0,0.5); }
    50% { border-color: rgba(255,0,0,0.1); }
  }
  @keyframes blink {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.3; }
  }
  @keyframes pulse {
    0%, 100% { transform: scale(1); opacity: 0.5; }
    50% { transform: scale(1.15); opacity: 0.25; }
  }
  @keyframes shockwave {
    0% { transform: scale(1); opacity: 0.9; }
    100% { transform: scale(12); opacity: 0; }
  }
  /* 視差・過剰アニメを避ける設定では装飾アニメを停止（UI/UX ルール準拠） */
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.001ms !important;
      animation-iteration-count: 1 !important;
    }
  }
`;

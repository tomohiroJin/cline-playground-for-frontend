import styled from 'styled-components';
import { galleryThemeVars, galleryTokens } from './gallery-theme';

export const PuzzlePageContainer = styled.div`
  ${galleryThemeVars}
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 20px;
  width: 100%;
  min-height: 100vh;
  /* 美術館の壁。グローバル背景グラデを覆い、配下だけをギャラリー色にする */
  background: ${galleryTokens.cream};
  color: var(--text-primary);

  /* 狭い画面・低い画面では余白を詰め、盤面に回す */
  @media (max-width: 480px) {
    padding: 40px 12px;
  }
  @media (max-height: 480px) {
    padding-top: 12px;
  }

  /* モーション過敏設定では配下の演出（fadeIn・紙吹雪・ディゾルブ・hover 移動等）を抑制する。
     配下限定なので他ゲームには波及しない。 */
  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
`;

export const SetupSection = styled.section`
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 30px;
  padding: 30px;
  background: ${galleryTokens.mat};
  border: 1px solid ${galleryTokens.frameBorder};
  border-radius: 6px;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.1);
  width: 100%;
  max-width: 700px;
  color: var(--text-primary);
`;

export const StartButton = styled.button`
  background: ${galleryTokens.ink};
  color: ${galleryTokens.cream};
  padding: 13px 34px;
  min-height: 44px;
  box-sizing: border-box;
  border: none;
  border-radius: 2px;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: 0.18em;
  margin-top: 24px;
  transition: all 0.3s ease;

  &:hover {
    transform: translateY(-2px);
    filter: brightness(1.15);
  }

  &:focus-visible {
    outline: 2px solid ${galleryTokens.ink};
    outline-offset: 2px;
  }

  &:disabled {
    background: #b8b0a2;
    cursor: not-allowed;
    transform: none;
  }
`;

export const GameSection = styled.section<{ $hasBanner?: boolean }>`
  /* 盤面の上の案内の分だけ、盤面の高さを譲る */
  ${({ $hasBanner }) => $hasBanner && '--board-vertical-reserve: 130px;'}
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  padding: 20px;
  background: var(--glass-bg);
  border: 1px solid ${galleryTokens.frameBorder};
  border-radius: 20px;
  max-width: 1000px;

  @media (max-width: 480px) {
    padding: 16px 6px;
  }
  @media (max-height: 480px) {
    padding-top: 8px;
  }
`;

/** 額装した盤面と、その脇に添えるもの（見本・結果）。横に入らなければ下へ折り返す */
export const Stage = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 16px;
  width: 100%;
  margin-bottom: 16px;
`;

export const Instructions = styled.div`
  margin: 40px 0;
  padding: 24px;
  background: ${galleryTokens.mat};
  border-left: 4px solid ${galleryTokens.gold};
  border-radius: 4px;
  width: 100%;
  max-width: 700px;
`;

export const InstructionsTitle = styled.h3`
  margin-top: 0;
  color: var(--text-primary);
  margin-bottom: 16px;
`;

export const InstructionsList = styled.ul`
  margin: 0;
  padding-left: 20px;
  color: var(--text-secondary);
  line-height: 1.8;

  li {
    margin-bottom: 8px;
  }
`;

/** 設定画面からタイトル（本日の一枚・鑑定チャレンジ・収蔵目録）へ戻るボタン */
export const BackToTitleButton = styled.button`
  margin: 0 0 24px;
  padding: 6px 18px;
  min-height: 44px;
  background: transparent;
  border: 1px solid ${galleryTokens.frameBorder};
  border-radius: 4px;
  color: ${galleryTokens.ink};
  cursor: pointer;
  font-size: 0.85rem;

  &:hover {
    background: ${galleryTokens.mat};
  }

  &:focus-visible {
    outline: 2px solid ${galleryTokens.ink};
    outline-offset: 2px;
  }
`;

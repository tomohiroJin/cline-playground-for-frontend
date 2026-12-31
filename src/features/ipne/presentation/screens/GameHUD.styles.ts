/**
 * ゲーム中の表示（体力・層と時間・ボス・右の端末の欄）のスタイル
 */
import styled, { css, keyframes } from 'styled-components';
import { DESK, DESK_SIDE, HUD, panelFrame } from '../hud-theme';

/** 被弾の知らせ。縁だけを赤くし、敵の構えと自分の位置が見えるようにする */
export const DamageOverlay = styled.div<{ $visible: boolean }>`
  position: absolute;
  inset: 0;
  box-shadow: inset 0 0 clamp(2rem, 8vmin, 5rem) clamp(0.375rem, 1.5vmin, 1rem) rgba(239, 68, 68, 0.75);
  opacity: ${props => (props.$visible ? 1 : 0)};
  pointer-events: none;
  transition: opacity 0.15s ease;
  z-index: 15;
`;

/** 層の名前と経過時間（上部中央） */
export const StageBanner = styled.div`
  position: absolute;
  top: 0.5rem;
  /* 狭い画面では、右上のボタンの列に触れないよう左へ寄せる */
  left: calc(50% - 4.75rem);
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.125rem;
  z-index: 20;
  pointer-events: none;
  text-shadow: 0 0 6px #000, 0 1px 2px #000;

  ${DESK} {
    top: 0.75rem;
    left: calc((100% - ${DESK_SIDE}) / 2);
  }
`;

export const StageName = styled.span`
  font-family: ${HUD.serif};
  font-size: clamp(0.8rem, 2vmin, 1.1rem);
  letter-spacing: 0.2em;
  /* 字間の分だけ右へ寄って見えるのを戻す */
  margin-right: -0.2em;
  color: ${HUD.lamp};
  white-space: nowrap;
`;

export const StageTime = styled.span`
  font-family: ${HUD.numeric};
  font-size: clamp(0.75rem, 1.8vmin, 0.95rem);
  color: ${HUD.text};
`;

/** 左上の体力と経験値。サイト共通のホームボタン（左上の約52px）の右か下に置く */
export const VitalsPanel = styled.div`
  position: absolute;
  top: 3.75rem;
  left: 0.75rem;
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 0.375rem 0.625rem;
  width: clamp(11rem, 46vw, 17rem);
  padding: 0.5rem 0.75rem;
  z-index: 20;
  ${panelFrame}

  ${DESK} {
    top: 0.75rem;
    left: 4.25rem;
  }
`;

export const LevelMark = styled.div`
  grid-row: 1 / span 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 2rem;
  font-family: ${HUD.numeric};
  font-size: 1.25rem;
  font-weight: bold;
  line-height: 1;
  color: ${HUD.signal};

  small {
    margin-bottom: 0.1875rem;
    font-size: 0.5625rem;
    font-weight: normal;
    letter-spacing: 0.1em;
    color: ${HUD.dim};
  }
`;

export const HPBarContainer = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  /* 体力は左端を基準に縮める */
  justify-content: flex-start;
  height: 1.125rem;
  overflow: hidden;
  background: #1d1417;
`;

export const HPBarFill = styled.div<{ $ratio: number; $color: string }>`
  width: ${props => Math.max(0, Math.min(1, props.$ratio)) * 100}%;
  height: 100%;
  background: linear-gradient(rgba(255, 255, 255, 0.28), transparent 45%, rgba(0, 0, 0, 0.25)) ${props => props.$color};
  transition: width 0.2s ease, background-color 0.2s ease;
`;

export const HPBarText = styled.span`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  padding-left: 0.5rem;
  font-family: ${HUD.numeric};
  font-size: 0.75rem;
  font-weight: bold;
  color: #fff;
  text-shadow: 0 1px 2px #000, 0 0 3px #000;
`;

export const ExperienceBar = styled.div`
  height: 0.3125rem;
  background: rgba(124, 232, 214, 0.14);
`;

export const ExperienceBarFill = styled.div<{ $ratio: number }>`
  width: ${props => `${Math.max(0, Math.min(1, props.$ratio)) * 100}%`};
  height: 100%;
  background: ${HUD.signal};
  transition: width 0.3s ease;
`;

/** 右上の操作の列。広い画面では、右の端末の欄いっぱいに広げる */
export const TerminalPanel = styled.div`
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
  z-index: 20;

  ${DESK} {
    align-items: stretch;
    width: calc(${DESK_SIDE} - 1.25rem);
  }
`;

export const TerminalButtons = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.25rem;

  ${DESK} {
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.375rem;
  }
`;

const glyph = css`
  svg {
    display: block;
    width: 1.125rem;
    height: 1.125rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

export const TerminalButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.125rem;
  height: 2.125rem;
  padding: 0;
  color: ${HUD.text};
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;
  ${panelFrame}
  ${glyph}

  &:hover {
    color: ${HUD.signal};
    border-color: ${HUD.signal};
  }

  &:focus-visible {
    outline: 2px solid ${HUD.signal};
    outline-offset: -3px;
  }

  ${DESK} {
    flex: 1;
  }
`;

export const KeyIndicator = styled.div<{ $hasKey: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 2.125rem;
  min-width: 2.125rem;
  color: ${props => (props.$hasKey ? '#ffd766' : '#5b666e')};
  filter: ${props => (props.$hasKey ? 'drop-shadow(0 0 5px rgba(255, 215, 102, 0.8))' : 'none')};
  transition: color 0.3s, filter 0.3s;
  ${glyph}
`;

const callOut = keyframes`
  0%, 100% { background: rgba(255, 181, 98, 0.22); }
  50% { background: rgba(255, 181, 98, 0.5); }
`;

/** 強化の選択を開くボタン。選べる強化があるときだけ目立たせる */
export const UpgradeButton = styled.button<{ $hasPoints: boolean }>`
  height: 2.125rem;
  padding: 0 0.625rem;
  font-size: 0.8125rem;
  font-weight: bold;
  white-space: nowrap;
  ${panelFrame}
  color: ${props => (props.$hasPoints ? '#fff3dc' : HUD.dim)};
  border-color: ${props => (props.$hasPoints ? HUD.lamp : HUD.line)};
  cursor: ${props => (props.$hasPoints ? 'pointer' : 'default')};
  ${props => props.$hasPoints && css`animation: ${callOut} 1.1s ease-in-out infinite;`}

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  ${DESK} {
    flex: 1 0 100%;
  }
`;

/** 能力値の一覧。狭い画面では出さず、一時停止の画面で見せる */
export const SideStats = styled.div`
  display: none;

  ${DESK} {
    display: block;
    padding: 0.625rem 0.875rem;
    ${panelFrame}
  }
`;

export const KeyGuideList = styled.ul`
  margin: 0.625rem 0 0;
  padding: 0.625rem 0 0;
  border-top: 1px solid ${HUD.line};
  list-style: none;
  font-size: 0.75rem;
`;

/** 使えない間は薄くする */
export const KeyGuideRow = styled.li<{ $ready: boolean }>`
  display: flex;
  align-items: center;
  gap: 0.625rem;
  margin-top: 0.25rem;
  color: ${HUD.text};
  opacity: ${props => (props.$ready ? 1 : 0.4)};

  kbd {
    min-width: 2.75rem;
    padding: 0.0625rem 0.25rem;
    border: 1px solid ${HUD.line};
    font-family: ${HUD.numeric};
    font-size: 0.6875rem;
    text-align: center;
    color: ${HUD.signal};
  }
`;

/** 一時停止の画面の能力値 */
export const PauseStats = styled.div`
  margin-bottom: 1.25rem;
  padding: 0.75rem 1rem;
  ${panelFrame}
`;

export const StatGrid = styled.dl`
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.25rem 1rem;
  min-width: 11rem;
  margin: 0;
  font-size: 0.75rem;

  dt {
    color: ${HUD.dim};
  }

  dd {
    margin: 0;
    font-family: ${HUD.numeric};
    font-weight: bold;
    text-align: right;
    color: ${HUD.text};
  }
`;

export const KeyRequiredMessage = styled.div`
  position: absolute;
  top: 38%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 0.875rem 1.5rem;
  font-family: ${HUD.serif};
  font-size: clamp(1rem, 2.6vmin, 1.25rem);
  text-align: center;
  white-space: nowrap;
  color: ${HUD.lamp};
  z-index: 100;
  ${panelFrame}
  border-color: ${HUD.lamp};

  ${DESK} {
    left: calc((100% - ${DESK_SIDE}) / 2);
  }
`;

export const KeyRequiredHint = styled.div`
  margin-top: 0.375rem;
  font-family: sans-serif;
  font-size: 0.8rem;
  color: ${HUD.text};
`;

/** ボスの体力（戦場の下端の中央） */
export const BossPanel = styled.div`
  position: absolute;
  bottom: 0.75rem;
  left: 50%;
  transform: translateX(-50%);
  width: min(82%, 34rem);
  z-index: 12;
  pointer-events: none;
  text-align: center;
  text-shadow: 0 0 6px #000, 0 1px 2px #000;

  /* 縦画面の戦場は、幅いっぱいの正方形で上端に付く。その下端に重ねる */
  @media (max-width: 480px) {
    top: calc(100vw - 3.25rem);
    bottom: auto;
  }
`;

export const BossName = styled.div`
  margin-bottom: 0.25rem;
  font-family: ${HUD.serif};
  font-size: clamp(0.85rem, 2.2vmin, 1.15rem);
  letter-spacing: 0.24em;
  margin-right: -0.24em;
  color: #ffe3d3;
`;

export const BossGauge = styled.div`
  height: 0.625rem;
  padding: 2px;
  background: rgba(8, 5, 8, 0.85);
  border: 1px solid rgba(255, 122, 92, 0.55);
`;

export const BossGaugeFill = styled.div<{ $ratio: number }>`
  width: ${props => Math.max(0, Math.min(1, props.$ratio)) * 100}%;
  height: 100%;
  background: linear-gradient(#ff8f6b, #d5301f);
  box-shadow: 0 0 8px rgba(255, 90, 60, 0.7);
  transition: width 0.25s ease-out;
`;

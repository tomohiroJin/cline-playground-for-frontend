/**
 * 回避・技のボタンと、その状態の表示のスタイル
 */
import styled from 'styled-components';
import { HUD } from '../hud-theme';

/** 右手で押すボタンのまとまり */
export const ActionButtonArea = styled.div`
  display: flex;
  align-items: center;
  gap: 0.625rem;
`;

/** いちばんよく押すので、右端にいちばん大きく置く */
export const AttackButton = styled.button<{ $ready: boolean }>`
  width: 5.5rem;
  height: 5.5rem;
  border-radius: 50%;
  border: 2px solid ${HUD.lamp};
  background: ${props => (props.$ready ? 'radial-gradient(circle at 40% 30%, #d98f45, #7d3f18)' : 'rgba(255, 255, 255, 0.06)')};
  color: white;
  font-size: 1.125rem;
  font-weight: bold;
  opacity: ${props => (props.$ready ? 1 : 0.55)};
  cursor: pointer;
  user-select: none;
  touch-action: none;

  &:active {
    transform: scale(0.95);
  }
`;

/** 技と回避は、攻撃の左に縦に並べる */
export const ActionButtonColumn = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-evenly;
  gap: 0.5rem;
`;

export const ActionButton = styled.button<{ $ready: boolean; $accent: string }>`
  width: 3.75rem;
  height: 3.75rem;
  border-radius: 50%;
  border: 2px solid ${props => (props.$ready ? props.$accent : 'rgba(255, 255, 255, 0.25)')};
  background: ${HUD.panel};
  box-shadow: ${props => (props.$ready ? `inset 0 0 12px ${props.$accent}55` : 'none')};
  color: ${props => (props.$ready ? props.$accent : HUD.dim)};
  font-size: 0.875rem;
  font-weight: bold;
  line-height: 1.2;
  opacity: ${props => (props.$ready ? 1 : 0.5)};
  cursor: ${props => (props.$ready ? 'pointer' : 'not-allowed')};
  user-select: none;
  touch-action: none;

  &:active {
    transform: scale(0.95);
  }
`;

/** 体力の欄の下の段。気力の棒と、残りの調査地点を横に並べる */
export const ActionStatusList = styled.div`
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.625rem;
  color: ${HUD.signal};
  font-size: 0.6875rem;
  font-weight: bold;
  white-space: nowrap;
`;

export const GaugeTrack = styled.div<{ $ready: boolean }>`
  position: relative;
  flex: 1;
  padding: 0 0.375rem;
  overflow: hidden;
  border: 1px solid ${props => (props.$ready ? HUD.lamp : HUD.line)};
  background: rgba(0, 0, 0, 0.45);
  color: ${HUD.text};
  line-height: 1.5;
`;

export const GaugeFill = styled.div<{ $ratio: number; $ready: boolean }>`
  position: absolute;
  inset: 0 auto 0 0;
  width: ${props => props.$ratio * 100}%;
  background: ${props => (props.$ready ? '#b0642a' : 'rgba(150, 110, 60, 0.6)')};
  transition: width 0.2s ease;
`;

export const GaugeLabel = styled.span`
  position: relative;
`;

/** キーの名前。タッチの端末では、画面のボタンがあるので出さない */
export const KeyName = styled.kbd`
  margin-left: 0.25rem;
  font: inherit;
  color: #cbd5e1;

  @media (hover: none) and (pointer: coarse) {
    display: none;
  }
`;

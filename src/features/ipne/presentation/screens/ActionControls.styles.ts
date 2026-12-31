/**
 * 回避・技のボタンと、その状態の表示のスタイル
 */
import styled from 'styled-components';

/** 十字ボタンの右に縦に並べる */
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
  background: ${props => (props.$ready ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.05)')};
  color: white;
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

export const ActionStatusList = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  color: #f8fafc;
  font-size: clamp(0.65rem, 1.5vmin, 0.8rem);
  font-weight: bold;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
`;

export const GaugeTrack = styled.div<{ $ready: boolean }>`
  position: relative;
  box-sizing: border-box;
  width: clamp(120px, 20vmin, 200px);
  padding: 0.125rem 0.375rem;
  overflow: hidden;
  border: 1px solid ${props => (props.$ready ? '#fbbf24' : 'rgba(255, 255, 255, 0.3)')};
  border-radius: 0.25rem;
  background: rgba(0, 0, 0, 0.55);
  white-space: nowrap;
`;

export const GaugeFill = styled.div<{ $ratio: number; $ready: boolean }>`
  position: absolute;
  inset: 0 auto 0 0;
  width: ${props => props.$ratio * 100}%;
  background: ${props => (props.$ready ? 'rgba(217, 119, 6, 0.85)' : 'rgba(37, 99, 235, 0.65)')};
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

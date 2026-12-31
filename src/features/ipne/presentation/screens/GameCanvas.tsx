/**
 * ゲームCanvasラッパーコンポーネント
 */
import React from 'react';
import {
  CanvasWrapper,
  Canvas,
} from '../IpnePage.styles';

/** GameCanvas の Props 定義 */
export interface GameCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  canvasWrapperRef: React.RefObject<HTMLDivElement | null>;
  /** 戦場に重ねる表示 */
  children?: React.ReactNode;
}

/**
 * 戦場の canvas と、その上に重ねる表示（描画は useGameRender が行う）
 */
export const GameCanvas: React.FC<GameCanvasProps> = ({ canvasRef, canvasWrapperRef, children }) => (
  <CanvasWrapper ref={canvasWrapperRef}>
    <Canvas
      ref={canvasRef}
      role="img"
      aria-label="迷路ゲーム画面"
      tabIndex={0}
    />
    {children}
  </CanvasWrapper>
);

import React from 'react';
import { GameCanvas } from '../styles';
import { CONSTANTS } from '../../domain/constants';

/** スコアボードと余白の高さ（px、styles.ts の GameCanvas と同じ値） */
const BASE_RESERVED_HEIGHT = 100;

type FieldProps = {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onInput: (e: React.MouseEvent | React.TouchEvent) => void;
  /** フィールドの上に足した表示の高さ（px）。画面からはみ出さないよう、その分だけ縮める */
  reservedHeight?: number;
};

// 画面シェイクは useGameLoop が rAF ループ内で canvas.style.transform を
// 毎フレーム更新して適用する（本コンポーネントは transform を触らない）。
export const Field: React.FC<FieldProps> = ({ canvasRef, onInput, reservedHeight = 0 }) => {
  const { WIDTH: W, HEIGHT: H } = CONSTANTS.CANVAS;

  return (
    <GameCanvas
      ref={canvasRef}
      width={W}
      height={H}
      style={reservedHeight > 0 ? { maxHeight: `calc(100vh - ${BASE_RESERVED_HEIGHT + reservedHeight}px)` } : undefined}
      onMouseMove={onInput}
      onMouseDown={onInput}
      onTouchMove={onInput}
      onTouchStart={onInput}
      role="img"
      aria-label="エアホッケーゲーム画面"
      tabIndex={0}
      data-testid="air-hockey-canvas"
    />
  );
};

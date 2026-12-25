/**
 * 画面の揺れ
 */
import type { GameLoopRefs } from './types';

/** 揺れを始める */
export const triggerShake = ({ shakeRef }: GameLoopRefs, intensity: number, duration: number): void => {
  shakeRef.current = { intensity, duration, startTime: Date.now() };
};

/**
 * 揺れを Canvas の transform に反映する
 *
 * ラリー中は React の再描画が起きないため、毎フレームここで更新しないと揺れて見えない。
 */
export const applyCanvasShake = ({ canvasRef, shakeRef }: GameLoopRefs, now: number): void => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const shake = shakeRef.current;
  if (!shake) {
    if (canvas.style.transform) canvas.style.transform = '';
    return;
  }
  const elapsed = now - shake.startTime;
  if (elapsed >= shake.duration) {
    shakeRef.current = null;
    canvas.style.transform = '';
    return;
  }
  const decay = 1 - elapsed / shake.duration;
  const offsetX = (Math.random() - 0.5) * 2 * shake.intensity * decay;
  const offsetY = (Math.random() - 0.5) * 2 * shake.intensity * decay;
  canvas.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
};

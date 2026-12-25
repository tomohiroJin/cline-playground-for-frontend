// ============================================================================
// Deep Sea Interceptor - 舞台の大きさと操作部の位置
// ============================================================================

import { clamp } from '../../../shared/utils/math-utils';
import { CONFIG } from '../domain/constants';

/** 操作部の高さ（舞台の座標） */
const CONTROLS_HEIGHT = 240;

/** 縦に余裕のある画面での、操作部の高さの上限（舞台の座標） */
const MAX_CONTROLS_HEIGHT = 420;

export interface StageLayout {
  /** 舞台の座標から画面の px への倍率 */
  scale: number;
  /** 操作部を含めた全体の高さ（舞台の座標） */
  height: number;
  controlsTop: number;
  controlsHeight: number;
  /** 操作部を舞台の下に出しているか（false なら舞台に重ねている） */
  isControlsBelow: boolean;
}

/** 画面の大きさから、舞台の倍率と操作部の位置を決める */
export function calculateStageLayout(viewportWidth: number, viewportHeight: number): StageLayout {
  const { width, height } = CONFIG.canvas;
  const widthScale = Math.min(1, viewportWidth / width);
  const spare = viewportHeight / widthScale - height;
  if (spare >= CONTROLS_HEIGHT && widthScale < 1) {
    const controlsHeight = clamp(spare, CONTROLS_HEIGHT, MAX_CONTROLS_HEIGHT);
    return {
      scale: widthScale,
      height: height + controlsHeight,
      controlsTop: height,
      controlsHeight,
      isControlsBelow: true,
    };
  }
  return {
    scale: Math.min(widthScale, viewportHeight / height),
    height,
    controlsTop: height - CONTROLS_HEIGHT,
    controlsHeight: CONTROLS_HEIGHT,
    isControlsBelow: false,
  };
}

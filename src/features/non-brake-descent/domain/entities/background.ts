import { CONFIG } from '../config';
import { mathUtils } from '../math-utils';
import { Building, Cloud } from '../types';

/** 雲を生成する */
export const createCloud = (): Cloud => ({
  x: CONFIG.screen.width + mathUtils.randomRange(0, 100),
  y: mathUtils.randomRange(0, CONFIG.screen.height * 0.4),
  size: mathUtils.randomRange(30, 80),
  speed: mathUtils.randomRange(0.3, 0.8),
  opacity: mathUtils.randomRange(0.1, 0.3),
});

/** ビルを生成する */
export const createBuilding = (x: number): Building => {
  const width = mathUtils.randomRange(30, 90);
  const windows = Math.floor(mathUtils.randomRange(3, 8));
  const cols = Math.floor(width / 12);
  return {
    x,
    width,
    height: mathUtils.randomRange(100, 300),
    windows,
    color: `hsl(${mathUtils.randomRange(200, 240)}, 30%, ${mathUtils.randomRange(15, 25)}%)`,
    windowLit: Array.from({ length: windows }, () =>
      Array.from({ length: cols }, () => mathUtils.randomBool(0.7))
    ),
  };
};

import { CONFIG } from '../config';
import { mathUtils } from '../math-utils';
import { Building, Cloud, RandomFn } from '../types';

/** 雲を生成する */
export const createCloud = (random: RandomFn): Cloud => ({
  x: CONFIG.screen.width + mathUtils.randomRange(random, 0, 100),
  y: mathUtils.randomRange(random, 0, CONFIG.screen.height * 0.4),
  size: mathUtils.randomRange(random, 30, 80),
  speed: mathUtils.randomRange(random, 0.3, 0.8),
  opacity: mathUtils.randomRange(random, 0.1, 0.3),
});

/** ビルを生成する */
export const createBuilding = (random: RandomFn, x: number): Building => {
  const width = mathUtils.randomRange(random, 30, 90);
  const windows = Math.floor(mathUtils.randomRange(random, 3, 8));
  const cols = Math.floor(width / 12);
  return {
    x,
    width,
    height: mathUtils.randomRange(random, 100, 300),
    windows,
    color: `hsl(${mathUtils.randomRange(random, 200, 240)}, 30%, ${mathUtils.randomRange(random, 15, 25)}%)`,
    windowLit: Array.from({ length: windows }, () =>
      Array.from({ length: cols }, () => mathUtils.randomBool(random, 0.7))
    ),
  };
};

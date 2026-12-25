// エフェクトの生成（位置や速さのばらつきは乱数で決める）

import type { Particle, Spark, Confetti, Decoration } from '../../domain/effect/types';
import { CANVAS, COLORS, RENDER } from './constants';
import { randomInt, randomRange } from '../../domain/shared/math-utils';

/** 衝突の粒子を生成 */
export const createParticle = (x: number, y: number, i: number): Particle => {
  const a = (i / RENDER.particleCount) * Math.PI * 2;
  return {
    x,
    y,
    vx: Math.cos(a) * 3,
    vy: Math.sin(a) * 3,
    life: 1,
    size: 3,
    color: COLORS.particle[i % 3],
  };
};

/** 衝突の火花を生成 */
export const createSpark = (x: number, y: number, angle: number, color: string): Spark => ({
  x: x - Math.cos(angle) * 20 + randomRange(Math.random, -15, 15),
  y: y - Math.sin(angle) * 20 + randomRange(Math.random, -15, 15),
  vx: -Math.cos(angle) * 8,
  vy: -Math.sin(angle) * 8,
  life: 0.5,
  color,
});

/** 紙吹雪を生成 */
export const createConfetti = (): Confetti => ({
  x: Math.random() * CANVAS.WIDTH,
  y: randomRange(Math.random, -700, 0),
  vx: randomRange(Math.random, -2, 2),
  vy: randomRange(Math.random, 3, 8),
  size: randomRange(Math.random, 5, 15),
  color: COLORS.confetti[randomInt(Math.random, COLORS.confetti.length)],
  rot: randomRange(Math.random, 0, 360),
  rotSpd: randomRange(Math.random, -7.5, 7.5),
});

/** ドリフトスモークパーティクル生成 */
export const createDriftSmoke = (x: number, y: number, angle: number): Particle => ({
  x: x - Math.cos(angle) * 12 + randomRange(Math.random, -5, 5),
  y: y - Math.sin(angle) * 12 + randomRange(Math.random, -5, 5),
  vx: randomRange(Math.random, -1, 1),
  vy: randomRange(Math.random, -1, 1),
  life: randomRange(Math.random, 0.3, 0.5),
  size: randomRange(Math.random, 3, 6),
  color: 'rgba(180,180,180,0.6)',
});

/** コース脇の飾りを生成 */
export const createDecoration = (x: number, y: number): Decoration => ({ x, y, variant: randomInt(Math.random, 3) });

// エフェクトの1フレーム更新

import type { Particle, Spark, Confetti } from './types';

/** パーティクル更新（純粋関数） */
export const updateParticles = (particles: readonly Particle[]): Particle[] =>
  particles
    .map(p => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, life: p.life - 0.05 }))
    .filter(p => p.life > 0);

/** スパーク更新（純粋関数） */
export const updateSparks = (sparks: readonly Spark[]): Spark[] =>
  sparks
    .map(p => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, life: p.life - 0.05 }))
    .filter(p => p.life > 0);

/** コンフェティ更新（ミューテーション） */
export const updateConfetti = (confetti: Confetti[], height: number): void => {
  confetti.forEach(i => {
    i.y += i.vy;
    i.rot += i.rotSpd;
    if (i.y > height) i.y = -20;
  });
};

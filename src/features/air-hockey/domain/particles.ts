/**
 * 破片（パーティクル）の生成と更新
 */
import { randomBetween } from './random';
import type { Particle, RandomFn, Vector } from './types';

/** 毎フレーム、破片を落としながら進め、寿命と上限を超えたものを消す */
export const updateParticles = (particles: Particle[], limit: number): void => {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
  // 上限を超えた分は、寿命の短い古い方から切り捨てる
  if (particles.length > limit) {
    particles.splice(0, particles.length - limit);
  }
};

/** ゴールの破片（scored は点を取られた側。cpu なら上のゴール） */
export const addGoalParticles = (
  random: RandomFn,
  particles: Particle[],
  count: number,
  scored: 'player' | 'cpu',
  canvas: { WIDTH: number; HEIGHT: number }
): void => {
  const isTop = scored === 'cpu';
  for (let i = 0; i < count; i++) {
    particles.push({
      x: canvas.WIDTH / 2 + randomBetween(random, -30, 30),
      y: isTop ? 5 : canvas.HEIGHT - 5,
      vx: randomBetween(random, -3, 3),
      vy: randomBetween(random, -4, 0) * (isTop ? 1 : -1),
      life: 40,
      maxLife: 40,
      color: isTop ? 'rgb(0, 255, 255)' : 'rgb(255, 68, 68)',
      size: randomBetween(random, 2, 6),
    });
  }
};

/** マレットがパックを打った瞬間の火花 */
export const addHitSparks = (random: RandomFn, particles: Particle[], count: number, at: Vector): void => {
  for (let i = 0; i < count; i++) {
    const angle = randomBetween(random, 0, Math.PI * 2);
    const speed = randomBetween(random, 1.5, 4.5);
    particles.push({
      x: at.x,
      y: at.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 18,
      maxLife: 18,
      color: '#fff2a8',
      size: randomBetween(random, 1.5, 3.5),
    });
  }
};

/** 障害物が壊れたときの破片 */
export const addObstacleParticles = (
  random: RandomFn,
  particles: Particle[],
  count: number,
  at: Vector,
  color: string
): void => {
  for (let i = 0; i < count; i++) {
    particles.push({
      x: at.x + randomBetween(random, -5, 5),
      y: at.y + randomBetween(random, -5, 5),
      vx: randomBetween(random, -3, 3),
      vy: randomBetween(random, -3, 3),
      life: 30,
      maxLife: 30,
      color,
      size: randomBetween(random, 2, 5),
    });
  }
};

/** シールドがパックを防いだときの破片（directionY は 1 で下、-1 で上へ飛ぶ） */
export const addShieldParticles = (
  random: RandomFn,
  particles: Particle[],
  count: number,
  at: Vector,
  directionY: 1 | -1
): void => {
  const [minVy, maxVy] = directionY === 1 ? [1, 3] : [-3, -1];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: at.x + randomBetween(random, -10, 10),
      y: at.y,
      vx: randomBetween(random, -2, 2),
      vy: randomBetween(random, minVy, maxVy),
      life: 20,
      maxLife: 20,
      color: 'rgb(255, 215, 0)',
      size: randomBetween(random, 2, 4),
    });
  }
};

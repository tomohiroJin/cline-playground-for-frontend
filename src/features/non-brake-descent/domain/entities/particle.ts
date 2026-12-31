import { CONFIG } from '../config';
import { mathUtils } from '../math-utils';
import { NearMissEffect, Particle, RandomFn, ScorePopup } from '../types';

/** パーティクルを1つ生成する */
export const createParticle = (
  random: RandomFn,
  x: number,
  y: number,
  color: string,
  lifetime: number = CONFIG.particle.lifetime
): Particle => ({
  x,
  y,
  color,
  vx: mathUtils.randomRange(random, -3, 3),
  vy: -random() * 5,
  life: lifetime,
});

/** 複数のパーティクルを生成する */
export const createParticles = (
  random: RandomFn,
  x: number,
  y: number,
  color: string,
  count: number = CONFIG.particle.defaultCount
): Particle[] =>
  Array.from({ length: count }, () => createParticle(random, x, y, color));

/** ジェットエフェクト用パーティクルを生成する */
export const createJetParticle = (
  random: RandomFn,
  x: number,
  y: number,
  dir: number
): Particle => ({
  x: x - dir * 10 + mathUtils.randomRange(random, -4, 4),
  y: y + 5,
  color: mathUtils.randomBool(random) ? '#ff6600' : '#ffaa00',
  vx: -dir * mathUtils.randomRange(random, 2, 5),
  vy: mathUtils.randomRange(random, -1, 1),
  life: mathUtils.randomRange(random, 15, 25),
});

/** スコアポップアップを生成する */
export const createScorePopup = (
  x: number,
  y: number,
  text: string,
  color = '#fff',
  vy = -2
): ScorePopup => ({
  x,
  y,
  text,
  color,
  life: 60,
  vy,
});

/** ニアミスエフェクトを生成する */
export const createNearMissEffect = (
  x: number,
  y: number
): NearMissEffect => ({
  x,
  y,
  life: 30,
  scale: 1,
});

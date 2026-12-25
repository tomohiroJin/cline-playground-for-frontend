import { addGoalParticles, addShieldParticles, updateParticles } from './particles';
import type { Particle } from './types';

const createParticle = (life: number): Particle => ({ x: 0, y: 0, vx: 1, vy: 2, life, maxLife: 40, color: '#fff', size: 2 });
const random = () => 0.5;

describe('破片', () => {
  it('落ちながら進み、寿命が尽きると消える', () => {
    const particles = [createParticle(1), createParticle(5)];
    updateParticles(particles, 10);
    expect(particles).toEqual([{ ...createParticle(4), x: 1, y: 2, vy: 2.1 }]);
  });

  it('上限を超えたら、古い方から消す', () => {
    const particles = [10, 20, 30].map(createParticle);
    updateParticles(particles, 2);
    expect(particles.map(p => p.life)).toEqual([19, 29]);
  });

  it('ゴールの破片は、上のゴールでは上へ、下のゴールでは下へ飛ぶ', () => {
    const canvas = { WIDTH: 600, HEIGHT: 1200 };
    const top: Particle[] = [];
    const bottom: Particle[] = [];
    addGoalParticles(random, top, 1, 'cpu', canvas);
    addGoalParticles(random, bottom, 1, 'player', canvas);
    expect(top[0]).toMatchObject({ x: 300, y: 5, vy: -2 });
    expect(bottom[0]).toMatchObject({ x: 300, y: 1195, vy: 2 });
  });

  it('シールドの破片は、指定した向きへ飛ぶ', () => {
    const particles: Particle[] = [];
    addShieldParticles(random, particles, 1, { x: 100, y: 8 }, 1);
    addShieldParticles(random, particles, 1, { x: 100, y: 1192 }, -1);
    expect(particles.map(p => p.vy)).toEqual([2, -2]);
  });
});

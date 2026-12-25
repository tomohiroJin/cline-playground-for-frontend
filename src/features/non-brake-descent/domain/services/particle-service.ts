import { createCloud } from '../entities/background';
import { mathUtils } from '../math-utils';
import { Cloud, NearMissEffect, Particle, RandomFn, ScorePopup } from '../types';

export const particleSys = {
  updateParticle: (p: Particle): Particle => ({
    ...p,
    x: p.x + p.vx,
    y: p.y + p.vy,
    vy: p.vy + 0.25,
    life: p.life - 1,
  }),
  updatePopup: (p: ScorePopup): ScorePopup => ({ ...p, y: p.y + p.vy, life: p.life - 1 }),
  updateNearMiss: (e: NearMissEffect): NearMissEffect => ({ ...e, life: e.life - 1, scale: e.scale + 0.1 }),
  updateCloud: (c: Cloud, speed: number): Cloud => ({ ...c, x: c.x - c.speed * (1 + speed * 0.1) }),
  updateAndFilter: <T extends { life: number }>(items: T[], fn: (value: T) => T, pred = (i: T) => i.life > 0): T[] =>
    items.map(fn).filter(pred),
  updateClouds: (random: RandomFn, clouds: Cloud[], speed: number, max = 8): Cloud[] => {
    let updated = clouds
      .map(cloud => particleSys.updateCloud(cloud, speed))
      .filter(cloud => cloud.x > -cloud.size);
    if (updated.length < max && mathUtils.randomBool(random, 0.02)) {
      updated = [...updated, createCloud(random)];
    }
    return updated;
  },
} as const;

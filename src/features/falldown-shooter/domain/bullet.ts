// 落ち物シューティング 弾丸モジュール

import type { BulletData, RandomFn } from './types';
import { uid } from './utils';

export const bulletDomain = {
  create: (
    random: RandomFn,
    x: number,
    y: number,
    dx: number = 0,
    dy: number = -1,
    pierce: boolean = false
  ): BulletData => ({ id: uid(random), x, y, dx, dy, pierce }),

  createSpread: (random: RandomFn, x: number, y: number, pierce: boolean): BulletData[] => [
    bulletDomain.create(random, x, y, 0, -1, pierce),
    bulletDomain.create(random, x, y, -1, -1, pierce),
    bulletDomain.create(random, x, y, 1, -1, pierce),
  ],

  createWithDownshot: (random: RandomFn, x: number, y: number, pierce: boolean): BulletData[] => [
    bulletDomain.create(random, x, y, 0, -1, pierce),
    bulletDomain.create(random, x, y + 1, 0, 1, pierce),
  ],

  createSpreadWithDownshot: (random: RandomFn, x: number, y: number, pierce: boolean): BulletData[] => [
    bulletDomain.create(random, x, y, 0, -1, pierce),
    bulletDomain.create(random, x, y, -1, -1, pierce),
    bulletDomain.create(random, x, y, 1, -1, pierce),
    bulletDomain.create(random, x, y + 1, 0, 1, pierce),
  ],

  move: (bullet: BulletData): BulletData => ({
    ...bullet,
    x: bullet.x + bullet.dx,
    y: bullet.y + bullet.dy,
  }),

  isValid: (bullet: BulletData, width: number, height: number): boolean =>
    bullet.y >= 0 && bullet.y < height && bullet.x >= 0 && bullet.x < width,
};

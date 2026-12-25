import { CONFIG } from '../config';
import { OBSTACLE_TYPE, RAMP_TYPE } from '../constants';
import { getCourseSection } from '../course-sections';
import type { CourseSection } from '../course-sections';
import { createBuilding, createCloud } from '../entities/background';
import { createObstacle } from '../entities/obstacle';
import { createRamp } from '../entities/ramp';
import { mathUtils } from '../math-utils';
import { Obstacle, Ramp, RandomFn } from '../types';

const isDefined = <T,>(value: T | undefined): value is T => value !== undefined;

/** 敵ごとの動きの個体差 */
const OBSTACLE_EXTRAS: Partial<Record<Obstacle['t'], (random: RandomFn) => Partial<Obstacle>>> = {
  [OBSTACLE_TYPE.ENEMY]: random => ({
    phase: mathUtils.randomRange(random, 0, Math.PI * 2),
    moveDir: mathUtils.randomBool(random) ? 1 : -1,
    walkPos: mathUtils.randomRange(random, 0, 100),
  }),
  [OBSTACLE_TYPE.ENEMY_V]: random => ({
    phase: mathUtils.randomRange(random, 0, Math.PI * 2),
    vSpeed: mathUtils.randomRange(random, 0.1, 0.2),
  }),
};

export const obstacleGen = {
  /** 配分に従って障害物を1つ作る（何も置かないときは undefined） */
  generate: (random: RandomFn, pos: number, weights: CourseSection['obstacles']): Obstacle | undefined => {
    const type = mathUtils.pickWeighted(random, weights);
    return type && createObstacle(type, pos, OBSTACLE_EXTRAS[type]?.(random));
  },
} as const;

/** どの速度でも、または HIGH で、跳ばないと越えられない障害物 */
const JUMP_TYPES: readonly Obstacle['t'][] = [OBSTACLE_TYPE.HOLE_L, OBSTACLE_TYPE.ROCK, OBSTACLE_TYPE.ENEMY];

/** 飛ぶ敵と、跳ぶ必要がある障害物を同じ坂に置くときの位置 */
const DUCK_THEN_JUMP_POS = { duck: 0.2, jump: 0.8 } as const;

/**
 * 飛ぶ敵（跳ぶと当たる）と跳ぶ必要がある障害物が同じ坂に並んだら、「くぐってから跳ぶ」順に離して置く。
 * 逆の順や近い位置だと、最高速では跳んだまま飛ぶ敵に当たり、避けられない
 */
const separateDuckAndJump = (obs: Obstacle[]): Obstacle[] => {
  const flying = obs.find(o => o.t === OBSTACLE_TYPE.ENEMY_V);
  const jump = obs.find(o => JUMP_TYPES.includes(o.t));
  if (!flying || !jump) return obs;
  return [
    { ...flying, pos: DUCK_THEN_JUMP_POS.duck },
    { ...jump, pos: DUCK_THEN_JUMP_POS.jump },
  ];
};

export const rampGen = {
  genObs: (random: RandomFn, i: number, total: number): Obstacle[] => {
    if (i <= 2 || i >= total - 2) return [];
    const section = getCourseSection(i, total);
    const count = mathUtils.randomBool(random, section.doubleRate) ? 2 : 1;
    const obs = (count === 2
      ? [mathUtils.randomRange(random, 0.2, 0.4), mathUtils.randomRange(random, 0.6, 0.8)]
      : [mathUtils.randomRange(random, 0.3, 0.7)]
    )
      .map(pos => obstacleGen.generate(random, pos, section.obstacles))
      .filter(isDefined);
    return separateDuckAndJump(obs);
  },
  selectType: (random: RandomFn, i: number, total: number): Ramp['type'] =>
    i <= 5 ? RAMP_TYPE.NORMAL : mathUtils.pickWeighted(random, getCourseSection(i, total).rampTypes),
  generate: (random: RandomFn, total: number): Ramp[] => {
    let dir: Ramp['dir'] = 1;
    return Array.from({ length: total }, (_, i) => {
      const ramp = createRamp(dir, rampGen.genObs(random, i, total), rampGen.selectType(random, i, total), i === total - 1);
      dir = dir * -1 as Ramp['dir'];
      return ramp;
    });
  },
} as const;

export const backgroundGen = {
  initBuildings: (random: RandomFn): ReturnType<typeof createBuilding>[] => {
    const buildings: ReturnType<typeof createBuilding>[] = [];
    for (let x = 0; x < CONFIG.screen.width + 200; x += mathUtils.randomRange(random, 50, 90)) {
      buildings.push(createBuilding(random, x));
    }
    return buildings;
  },
  initClouds: (random: RandomFn, n = 6): ReturnType<typeof createCloud>[] =>
    Array.from({ length: n }, () => createCloud(random)),
} as const;

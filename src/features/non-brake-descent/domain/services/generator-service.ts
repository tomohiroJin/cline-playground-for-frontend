import { CONFIG } from '../config';
import { OBSTACLE_TYPE, RAMP_TYPE } from '../constants';
import { createBuilding, createCloud } from '../entities/background';
import { createObstacle } from '../entities/obstacle';
import { createRamp } from '../entities/ramp';
import { mathUtils } from '../math-utils';
import { Obstacle, Ramp } from '../types';

const isDefined = <T,>(value: T | undefined): value is T => value !== undefined;

type ObstacleGenEntry = {
  maxProb: number;
  type: Obstacle['t'];
  extras?: () => Partial<Obstacle>;
};

const OBSTACLE_TABLE: ObstacleGenEntry[] = [
    { maxProb: 0.1, type: OBSTACLE_TYPE.HOLE_S },
    { maxProb: 0.18, type: OBSTACLE_TYPE.HOLE_L },
    { maxProb: 0.28, type: OBSTACLE_TYPE.ROCK },
    {
      maxProb: 0.4,
      type: OBSTACLE_TYPE.ENEMY,
      extras: () => ({
        phase: mathUtils.randomRange(0, Math.PI * 2),
        moveDir: mathUtils.randomBool() ? 1 : -1,
        walkPos: mathUtils.randomRange(0, 100),
      }),
    },
    {
      maxProb: 0.48,
      type: OBSTACLE_TYPE.ENEMY_V,
      extras: () => ({
        phase: mathUtils.randomRange(0, Math.PI * 2),
        vSpeed: mathUtils.randomRange(0.1, 0.2),
      }),
    },
    { maxProb: 0.62, type: OBSTACLE_TYPE.SCORE },
    { maxProb: 0.72, type: OBSTACLE_TYPE.REVERSE },
    { maxProb: 0.8, type: OBSTACLE_TYPE.FORCE_JUMP },
];

export const obstacleGen = {
  table: OBSTACLE_TABLE,
  generate: (pos: number): Obstacle | undefined => {
    const entry = obstacleGen.table.find(candidate => Math.random() < candidate.maxProb);
    return entry ? createObstacle(entry.type, pos, entry.extras ? entry.extras() : {}) : undefined;
  },
} as const;

export const rampGen = {
  genObs: (i: number, total: number): Obstacle[] => {
    if (i <= 2 || i >= total - 2) return [];
    const diff = Math.min(1, i / 60);
    const count = mathUtils.randomBool(0.2 + diff * 0.2) ? 2 : 1;
    return (count === 2
      ? [mathUtils.randomRange(0.2, 0.4), mathUtils.randomRange(0.6, 0.8)]
      : [mathUtils.randomRange(0.3, 0.7)]
    )
      .map(obstacleGen.generate)
      .filter(isDefined);
  },
  selectType: (i: number): Ramp['type'] =>
    i <= 5 || !mathUtils.randomBool(0.25)
      ? RAMP_TYPE.NORMAL
      : ([RAMP_TYPE.STEEP, RAMP_TYPE.GENTLE, RAMP_TYPE.V_SHAPE][
          Math.floor(Math.random() * 3)
        ] ?? RAMP_TYPE.NORMAL),
  generate: (total: number): Ramp[] => {
    let dir: Ramp['dir'] = 1;
    return Array.from({ length: total }, (_, i) => {
      const ramp = createRamp(dir, rampGen.genObs(i, total), rampGen.selectType(i), i === total - 1);
      dir = dir * -1 as Ramp['dir'];
      return ramp;
    });
  },
} as const;

export const backgroundGen = {
  initBuildings: (): ReturnType<typeof createBuilding>[] => {
    const buildings: ReturnType<typeof createBuilding>[] = [];
    for (let x = 0; x < CONFIG.screen.width + 200; x += mathUtils.randomRange(50, 90)) {
      buildings.push(createBuilding(x));
    }
    return buildings;
  },
  initClouds: (n = 6): ReturnType<typeof createCloud>[] =>
    Array.from({ length: n }, () => createCloud()),
} as const;

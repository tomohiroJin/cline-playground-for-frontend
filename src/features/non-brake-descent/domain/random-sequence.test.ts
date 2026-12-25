import { createSeededRandom } from '../../../tests/seeded-random';
import { SPEED_RANK } from './constants';
import { COURSE_SECTIONS } from './course-sections';
import { createBuilding, createCloud } from './entities/background';
import { createJetParticle, createParticle, createParticles } from './entities/particle';
import { mathUtils } from './math-utils';
import { createDust } from './services/dust-service';
import { backgroundGen, obstacleGen, rampGen } from './services/generator-service';
import { particleSys } from './services/particle-service';
import { spawnSpeedLines } from './services/speed-line-service';
import type { SpeedLine } from './services/speed-line-service';
import type { Cloud } from './types';

// 種を固定した乱数での結果の記録。乱数を呼ぶ順番か回数が変わると、値がずれて失敗する
describe('乱数の順番と回数', () => {
  let random: () => number;

  beforeEach(() => {
    random = createSeededRandom(20261225);
    jest.spyOn(Math, 'random').mockImplementation(() => random());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** 1件を1行にして記録を短くする */
  const lines = (values: readonly unknown[]): string[] => values.map(value => JSON.stringify(value));

  it('コース（ランプと障害物）を生成する', () => {
    expect({ ramps: lines(rampGen.generate(Math.random, 100)), next: random() }).toMatchSnapshot();
  });

  it('障害物を1つずつ生成する', () => {
    const obstacles = Array.from({ length: 30 }, () => obstacleGen.generate(Math.random, 0.5, COURSE_SECTIONS[0].obstacles) ?? null);
    expect({ obstacles: lines(obstacles), next: random() }).toMatchSnapshot();
  });

  it('背景を生成する', () => {
    expect({
      buildings: lines(backgroundGen.initBuildings(Math.random)),
      clouds: lines(backgroundGen.initClouds(Math.random)),
      building: createBuilding(Math.random, 10),
      cloud: createCloud(Math.random),
      next: random(),
    }).toMatchSnapshot();
  });

  it('雲を進めながら足す', () => {
    let clouds: Cloud[] = [];
    for (let i = 0; i < 300; i++) clouds = particleSys.updateClouds(Math.random, clouds, 5);
    expect({ clouds: lines(clouds), next: random() }).toMatchSnapshot();
  });

  it('粒子・土煙・スピードラインを作る', () => {
    let speedLines: SpeedLine[] = [];
    for (let i = 0; i < 20; i++) speedLines = spawnSpeedLines(Math.random, speedLines, SPEED_RANK.HIGH, 400, 600);
    expect({
      particle: createParticle(Math.random, 1, 2, '#fff'),
      particles: lines(createParticles(Math.random, 1, 2, '#fff')),
      jets: lines([createJetParticle(Math.random, 1, 2, 1), createJetParticle(Math.random, 1, 2, -1)]),
      dust: lines(createDust(Math.random, 100, 200, 5)),
      speedLines: lines(speedLines),
      next: random(),
    }).toMatchSnapshot();
  });

  it('範囲と確率の乱数', () => {
    const rounds = Array.from({ length: 6 }, () => [mathUtils.randomRange(Math.random, 5, 10), mathUtils.randomBool(Math.random), mathUtils.randomBool(Math.random, 0.2)]);
    expect({ rounds: lines(rounds), next: random() }).toMatchSnapshot();
  });
});

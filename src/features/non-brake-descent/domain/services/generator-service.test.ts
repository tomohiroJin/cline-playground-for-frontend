import { rampGen, obstacleGen, backgroundGen } from './generator-service';
import { CONFIG } from '../config';
import { OBSTACLE_TYPE, RAMP_TYPE } from '../constants';
import { COURSE_SECTIONS, getCourseSection } from '../course-sections';
import { createSeededRandom } from '../seeded-random';
import { collisionDomain } from './collision-service';
import type { Obstacle } from '../types';

describe('obstacleGen', () => {
  describe('generate', () => {
    describe.each(COURSE_SECTIONS)('$name の配分', ({ obstacles }) => {
      it('乱数1回で、定義どおりの割合の障害物を選ぶこと', () => {
        const total = 1000;
        const counts = new Map<string | undefined, number>();
        for (let i = 0; i < total; i++) {
          // 種類を決める最初の1回だけ、0〜1 をまんべんなく動かす
          const random = jest.fn(() => 0.5).mockReturnValueOnce((i + 0.5) / total);
          const type = obstacleGen.generate(random, 0.5, obstacles)?.t;
          counts.set(type, (counts.get(type) ?? 0) + 1);
          const isEnemy = type === OBSTACLE_TYPE.ENEMY || type === OBSTACLE_TYPE.ENEMY_V;
          if (!isEnemy) expect(random).toHaveBeenCalledTimes(1);
        }
        expect(Object.fromEntries(counts)).toEqual(
          Object.fromEntries(obstacles.map(({ value, weight }) => [value, (weight / 100) * total]))
        );
      });
    });

    it('歩く敵には、動きの個体差が付くこと', () => {
      const obstacle = obstacleGen.generate(() => 0.29, 0.4, [{ value: OBSTACLE_TYPE.ENEMY, weight: 1 }]);
      expect(obstacle).toMatchObject({ t: OBSTACLE_TYPE.ENEMY, pos: 0.4, passed: false });
      expect(obstacle!.phase).toBeDefined();
      expect(obstacle!.moveDir).toBeDefined();
      expect(obstacle!.walkPos).toBeDefined();
    });
  });
});

describe('rampGen', () => {
  let randomSpy: jest.SpyInstance;

  beforeEach(() => {
    randomSpy = jest.spyOn(Math, 'random');
  });

  afterEach(() => {
    randomSpy.mockRestore();
  });

  describe('genObs', () => {
    describe('正常系', () => {
      it('中間のランプでは障害物を生成する', () => {
        // Arrange: random を 0.5 にして障害物が生成されるようにする
        randomSpy.mockReturnValue(0.5);
        const total = 20;
        const i = 10;

        // Act
        const obstacles = rampGen.genObs(Math.random, i, total);

        // Assert
        expect(obstacles.length).toBeGreaterThanOrEqual(1);
      });

      it('乱数が低い値の場合、障害物が生成される', () => {
        // Arrange: 先頭の HOLE_S に合致するよう 0.05 を返す
        randomSpy.mockReturnValue(0.05);
        const total = 20;
        const i = 10;

        // Act
        const obstacles = rampGen.genObs(Math.random, i, total);

        // Assert
        expect(obstacles.length).toBeGreaterThanOrEqual(1);
        obstacles.forEach((obs) => {
          expect(obs.t).toBe(OBSTACLE_TYPE.HOLE_S);
        });
      });
    });

    describe('境界値', () => {
      it('最初の2ランプ (i<=2) では障害物を生成しない', () => {
        // Arrange
        randomSpy.mockReturnValue(0.05);

        // Act & Assert
        expect(rampGen.genObs(Math.random, 0, 20)).toEqual([]);
        expect(rampGen.genObs(Math.random, 1, 20)).toEqual([]);
        expect(rampGen.genObs(Math.random, 2, 20)).toEqual([]);
      });

      it('最後の2ランプ (i>=total-2) では障害物を生成しない', () => {
        // Arrange
        randomSpy.mockReturnValue(0.05);
        const total = 20;

        // Act & Assert
        expect(rampGen.genObs(Math.random, 18, total)).toEqual([]);
        expect(rampGen.genObs(Math.random, 19, total)).toEqual([]);
      });
    });
  });

  describe('飛ぶ敵と跳ぶ必要がある障害物の並び', () => {
    it('同じ坂に出たら、くぐってから跳ぶ順に離れて並ぶこと', () => {
      randomSpy.mockRestore();
      const ramps = Array.from({ length: 200 }, (_, seed) => rampGen.generate(createSeededRandom(seed), 100)).flat();
      const mixed = ramps.filter(
        ({ obs }) =>
          obs.some(o => o.t === OBSTACLE_TYPE.ENEMY_V) &&
          obs.some(o => ([OBSTACLE_TYPE.HOLE_L, OBSTACLE_TYPE.ROCK, OBSTACLE_TYPE.ENEMY] as Obstacle['t'][]).includes(o.t))
      );
      expect(mixed.length).toBeGreaterThan(100);
      for (const { obs } of mixed) {
        expect(obs[0].t).toBe(OBSTACLE_TYPE.ENEMY_V);
        expect(obs[1].pos - obs[0].pos).toBeCloseTo(0.6);
      }
    });
  });

  describe('selectType', () => {
    describe('正常系', () => {
      it('最初の5ランプ以内では常に NORMAL を返す', () => {
        // Arrange
        randomSpy.mockReturnValue(0.1);

        // Act & Assert
        expect(rampGen.selectType(Math.random, 0, 100)).toBe(RAMP_TYPE.NORMAL);
        expect(rampGen.selectType(Math.random, 3, 100)).toBe(RAMP_TYPE.NORMAL);
        expect(rampGen.selectType(Math.random, 5, 100)).toBe(RAMP_TYPE.NORMAL);
      });

      it.each(COURSE_SECTIONS.map((section, k) => ({ ...section, index: [20, 50, 80][k] })))(
        '$name の坂の形が、定義どおりの割合になること',
        ({ index, rampTypes }) => {
          const total = 1000;
          const counts: Record<string, number> = {};
          for (let i = 0; i < total; i++) {
            const type = rampGen.selectType(() => (i + 0.5) / total, index, 100);
            counts[type] = (counts[type] ?? 0) + 1;
          }
          expect(counts).toEqual(Object.fromEntries(rampTypes.map(({ value, weight }) => [value, (weight / 100) * total])));
        }
      );
    });
  });

  describe('generate', () => {
    describe('正常系', () => {
      it('指定した数のランプを生成する', () => {
        // Arrange
        randomSpy.mockReturnValue(0.5);
        const total = 10;

        // Act
        const ramps = rampGen.generate(Math.random, total);

        // Assert
        expect(ramps).toHaveLength(total);
      });

      it('ランプの方向が交互に切り替わる', () => {
        // Arrange
        randomSpy.mockReturnValue(0.5);

        // Act
        const ramps = rampGen.generate(Math.random, 4);

        // Assert
        expect(ramps[0].dir).toBe(1);
        expect(ramps[1].dir).toBe(-1);
        expect(ramps[2].dir).toBe(1);
        expect(ramps[3].dir).toBe(-1);
      });

      it('同じ種からは同じコース、違う種からは違うコースができる', () => {
        const generate = (seed: number) => rampGen.generate(createSeededRandom(seed), 100);
        expect(generate(1)).toEqual(generate(1));
        expect(generate(1)).not.toEqual(generate(2));
      });

      it('通しで作ったコースでも、危険物の割合が区間の定義どおりになる', () => {
        const courses = Array.from({ length: 1000 }, (_, seed) => rampGen.generate(createSeededRandom(seed), 100));
        const measured = COURSE_SECTIONS.map(section => {
          let slots = 0;
          let dangers = 0;
          for (const ramps of courses) {
            ramps.forEach(({ obs }, i) => {
              if (i <= 2 || i >= 98 || getCourseSection(i, 100) !== section) return;
              slots += obs.length;
              dangers += obs.filter(({ t }) => collisionDomain.isDangerous(t)).length;
            });
          }
          return dangers / slots;
        });
        // 「何も置かない」分は数に入らないので、置いた障害物の中での割合で比べる
        const defined = COURSE_SECTIONS.map(({ obstacles }) => {
          const placed = obstacles.filter(({ value }) => value !== undefined);
          const sum = (list: typeof placed) => list.reduce((total, { weight }) => total + weight, 0);
          return sum(placed.filter(({ value }) => value !== undefined && collisionDomain.isDangerous(value))) / sum(placed);
        });
        measured.forEach((rate, i) => expect(Math.abs(rate - defined[i])).toBeLessThan(0.01));
      });

      it('最後のランプが isGoal=true になる', () => {
        // Arrange
        randomSpy.mockReturnValue(0.5);

        // Act
        const ramps = rampGen.generate(Math.random, 5);

        // Assert
        expect(ramps[4].isGoal).toBe(true);
        ramps.slice(0, 4).forEach((r) => {
          expect(r.isGoal).toBe(false);
        });
      });
    });
  });
});

describe('backgroundGen', () => {
  let randomSpy: jest.SpyInstance;

  beforeEach(() => {
    randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  afterEach(() => {
    randomSpy.mockRestore();
  });

  describe('initBuildings', () => {
    it('建物の配列を生成する', () => {
      // Arrange & Act
      const buildings = backgroundGen.initBuildings(Math.random);

      // Assert
      expect(buildings.length).toBeGreaterThan(0);
      buildings.forEach((b) => {
        expect(typeof b.x).toBe('number');
        expect(typeof b.width).toBe('number');
        expect(typeof b.height).toBe('number');
      });
    });

    it('建物が画面幅+200以内に収まる', () => {
      // Arrange & Act
      const buildings = backgroundGen.initBuildings(Math.random);

      // Assert
      buildings.forEach((b) => {
        expect(b.x).toBeLessThan(CONFIG.screen.width + 200);
      });
    });
  });

  describe('initClouds', () => {
    it('デフォルトで6個の雲を生成する', () => {
      // Arrange & Act
      const clouds = backgroundGen.initClouds(Math.random);

      // Assert
      expect(clouds).toHaveLength(6);
    });

    it('指定した数の雲を生成する', () => {
      // Arrange & Act
      const clouds = backgroundGen.initClouds(Math.random, 3);

      // Assert
      expect(clouds).toHaveLength(3);
    });
  });
});

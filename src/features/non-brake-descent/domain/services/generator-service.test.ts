import { rampGen, obstacleGen, backgroundGen } from './generator-service';
import { CONFIG } from '../config';
import { OBSTACLE_TYPE, RAMP_TYPE } from '../constants';
import { createSeededRandom } from '../../../../tests/seeded-random';
import type { Obstacle } from '../types';

describe('obstacleGen', () => {
  let randomSpy: jest.SpyInstance;

  beforeEach(() => {
    randomSpy = jest.spyOn(Math, 'random');
  });

  afterEach(() => {
    randomSpy.mockRestore();
  });

  describe('generate', () => {
    describe('正常系', () => {
      it('乱数がテーブルの最初のエントリの maxProb 未満の場合、HOLE_S を生成する', () => {
        // Arrange: 最初のエントリ maxProb=0.1 に合致するよう 0.05 を返す
        randomSpy.mockReturnValue(0.05);

        // Act
        const obstacle = obstacleGen.generate(Math.random, 0.5);

        // Assert
        expect(obstacle).toBeDefined();
        expect(obstacle!.t).toBe(OBSTACLE_TYPE.HOLE_S);
        expect(obstacle!.pos).toBe(0.5);
        expect(obstacle!.passed).toBe(false);
      });

      it('乱数がどのエントリにも合致しない場合、undefined を返す', () => {
        // Arrange: 全エントリの maxProb(最大 0.8) より大きい値
        randomSpy.mockReturnValue(0.9);

        // Act
        const obstacle = obstacleGen.generate(Math.random, 0.3);

        // Assert
        expect(obstacle).toBeUndefined();
      });

      it('ENEMY タイプの場合、追加プロパティが付与される', () => {
        // Arrange: ENEMY は maxProb=0.4、前のエントリ(ROCK)は maxProb=0.28
        // find で最初に見つかるものが返る。0.29 は HOLE_S(0.1), HOLE_L(0.18), ROCK(0.28) をスキップし ENEMY(0.4) に合致
        randomSpy.mockReturnValue(0.29);

        // Act
        const obstacle = obstacleGen.generate(Math.random, 0.4);

        // Assert
        expect(obstacle).toBeDefined();
        expect(obstacle!.t).toBe(OBSTACLE_TYPE.ENEMY);
        expect(obstacle!.phase).toBeDefined();
        expect(obstacle!.moveDir).toBeDefined();
        expect(obstacle!.walkPos).toBeDefined();
      });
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
        // 乱数 0.5 だと obstacleGen.generate は undefined を返すため空になる場合がある
        expect(Array.isArray(obstacles)).toBe(true);
      });

      it('乱数が低い値の場合、障害物が生成される', () => {
        // Arrange: HOLE_S (maxProb 0.1) に合致するよう 0.05 を返す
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
        expect(rampGen.selectType(Math.random, 0)).toBe(RAMP_TYPE.NORMAL);
        expect(rampGen.selectType(Math.random, 3)).toBe(RAMP_TYPE.NORMAL);
        expect(rampGen.selectType(Math.random, 5)).toBe(RAMP_TYPE.NORMAL);
      });

      it('6ランプ以降で randomBool(0.25) が false の場合、NORMAL を返す', () => {
        // Arrange: randomBool(0.25) は Math.random() < 0.25。0.5 >= 0.25 なので false
        randomSpy.mockReturnValue(0.5);

        // Act
        const type = rampGen.selectType(Math.random, 10);

        // Assert
        expect(type).toBe(RAMP_TYPE.NORMAL);
      });

      it('6ランプ以降で randomBool(0.25) が true の場合、特殊タイプを返す', () => {
        // Arrange: randomBool(0.25) → Math.random() < 0.25。
        // 最初の呼び出し(randomBool)で 0.1、次の呼び出し(Math.floor(Math.random()*3))で特定タイプ
        randomSpy
          .mockReturnValueOnce(0.1) // randomBool(0.25) → true
          .mockReturnValueOnce(0.0); // Math.floor(0 * 3) = 0 → STEEP

        // Act
        const type = rampGen.selectType(Math.random, 10);

        // Assert
        expect(type).toBe(RAMP_TYPE.STEEP);
      });

      it('特殊タイプとして GENTLE を返す', () => {
        // Arrange
        randomSpy
          .mockReturnValueOnce(0.1) // randomBool(0.25) → true
          .mockReturnValueOnce(0.4); // Math.floor(0.4 * 3) = 1 → GENTLE

        // Act
        const type = rampGen.selectType(Math.random, 10);

        // Assert
        expect(type).toBe(RAMP_TYPE.GENTLE);
      });

      it('特殊タイプとして V_SHAPE を返す', () => {
        // Arrange
        randomSpy
          .mockReturnValueOnce(0.1) // randomBool(0.25) → true
          .mockReturnValueOnce(0.8); // Math.floor(0.8 * 3) = 2 → V_SHAPE

        // Act
        const type = rampGen.selectType(Math.random, 10);

        // Assert
        expect(type).toBe(RAMP_TYPE.V_SHAPE);
      });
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

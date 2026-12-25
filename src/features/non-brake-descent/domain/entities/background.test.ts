import { CONFIG } from '../config';
import { createBuilding, createCloud } from './background';

describe('background', () => {
  // Math.random をモックして決定的なテストにする
  let randomSpy: jest.SpyInstance;

  beforeEach(() => {
    randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  afterEach(() => {
    randomSpy.mockRestore();
  });

  describe('createCloud', () => {
    it('雲を生成する', () => {
      // Arrange & Act
      const cloud = createCloud(Math.random);

      // Assert
      expect(typeof cloud.x).toBe('number');
      expect(typeof cloud.y).toBe('number');
      expect(typeof cloud.size).toBe('number');
      expect(typeof cloud.speed).toBe('number');
      expect(typeof cloud.opacity).toBe('number');
    });

    it('x が画面幅以上の位置に生成される', () => {
      // Arrange & Act
      const cloud = createCloud(Math.random);

      // Assert
      expect(cloud.x).toBeGreaterThanOrEqual(CONFIG.screen.width);
    });
  });

  describe('createBuilding', () => {
    it('建物を生成する', () => {
      // Arrange & Act
      const building = createBuilding(Math.random, 50);

      // Assert
      expect(building.x).toBe(50);
      expect(typeof building.width).toBe('number');
      expect(typeof building.height).toBe('number');
      expect(typeof building.windows).toBe('number');
      expect(typeof building.color).toBe('string');
      expect(Array.isArray(building.windowLit)).toBe(true);
    });

    it('windowLit が windows x cols の二次元配列になる', () => {
      // Arrange & Act
      const building = createBuilding(Math.random, 0);

      // Assert
      expect(building.windowLit.length).toBe(building.windows);
      const cols = Math.floor(building.width / 12);
      building.windowLit.forEach((row) => {
        expect(row.length).toBe(cols);
        row.forEach((lit) => {
          expect(typeof lit).toBe('boolean');
        });
      });
    });
  });
});

import { createSeededRandom } from '../../../../tests/seeded-random';
import { gameStateFactory } from '../../application/entity-factory';
import { mazeService } from '../../domain/services/maze-service';
import { planHideView, wakePose, WAKE_DURATION } from './camera-rig';
import { EYE_HEIGHT } from './geometry';

describe('隠れたときの見え方', () => {
  afterEach(() => jest.restoreAllMocks());

  test('隅を背にして、開いた側を向く', () => {
    const maze = [[1, 1, 1, 1], [1, 0, 0, 1], [1, 0, 0, 1], [1, 1, 1, 1]];
    const view = planHideView(maze, { x: 1.5, y: 1.5 });
    expect(view.angle).toBeCloseTo(Math.PI / 4);
    expect(view.backX).toBeLessThan(0);
    expect(view.backZ).toBeLessThan(0);
  });

  test.each(['EASY', 'NORMAL', 'HARD'] as const)('%s のどの隠れ場所でも、正面 1.4 セル先まで通路が見える', difficulty => {
    const blocked = Array.from({ length: 40 }, (_, i) => i + 1).flatMap(seed => {
      jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(seed));
      const g = gameStateFactory.create(difficulty);
      return g.hideSpots.filter(s => {
        const { angle } = planHideView(g.maze, s);
        return !mazeService.hasLineOfSight(g.maze, s.x, s.y, s.x + Math.cos(angle) * 1.4, s.y + Math.sin(angle) * 1.4);
      });
    });
    expect(blocked).toEqual([]);
  });
});

describe('起き上がる動き', () => {
  test('床の高さから始まり、終わると普段の目の高さで水平になる', () => {
    expect(wakePose(0, false).height).toBeLessThan(0.5);
    expect(wakePose(WAKE_DURATION, false)).toEqual({ height: EYE_HEIGHT, pitch: 0, roll: 0 });
  });

  test('動きを減らす設定では、最初から普段の姿勢にする', () => {
    expect(wakePose(0, true)).toEqual({ height: EYE_HEIGHT, pitch: 0, roll: 0 });
  });
});
